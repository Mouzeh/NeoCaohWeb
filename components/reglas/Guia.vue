<script setup lang="ts">
import { SITE } from "~/data/site";
import { FUENTE, OSS_URL, REGLAS_TXT } from "~/data/reglas-textos";
import { CABECERAS } from "~/data/reglas-cabeceras";
import { cartasDe, filtrarReglas, imagenCarta, logoEdicion, plano, REGLAS_BASE, type GuiaDatos, type Lang } from "~/composables/useReglas";

const props = defineProps<{ lang: Lang }>();
const t = REGLAS_TXT[props.lang];
const base = REGLAS_BASE[props.lang];
const otra: Lang = props.lang === "es" ? "en" : "es";

// Cada idioma va en su propio archivo: el teléfono baja sólo el que usa
const datos = (props.lang === "en"
  ? (await import("~/data/reglas/en.json")).default
  : (await import("~/data/reglas/es.json")).default) as unknown as GuiaDatos;

const route = useRoute();
const router = useRouter();

// ── Filtros: viven en la URL para poder compartirlos ──
const slug = computed(() => String(route.params.slug ?? ""));
const cartaSlug = computed(() => (datos.cartas[slug.value] ? slug.value : undefined));
const carta = computed(() => (cartaSlug.value ? datos.cartas[cartaSlug.value] : undefined));
const duda = computed(() => {
  const s = cartaSlug.value ? route.query.duda : slug.value;
  return datos.dudas.find((d) => d.slug === s);
});
const nombreEd = Object.fromEntries(datos.ediciones.map((e) => [e.id, e.n]));
if (slug.value && !carta.value && !duda.value) {
  // /reglas/entei: el nombre solo existe en varias ediciones, se buscan todas
  const nombre = Object.values(datos.cartas).find((c) => plano(c.n).replace(/[^a-z0-9]+/g, "-") === slug.value)?.n;
  if (nombre) await navigateTo({ path: base, query: { q: nombre } }, { redirectCode: 301 });
  else throw createError({ statusCode: 404, statusMessage: "Página no encontrada", fatal: true });
}
const hermanas = computed(() => Object.entries(datos.cartas).filter(([s, c]) => c.n === carta.value?.n && s !== cartaSlug.value));

const q = ref(String(route.query.q ?? ""));
const activo = computed(() => !!(q.value.trim() || carta.value || duda.value));

function ruta(c?: string, d?: string) {
  const query: Record<string, string> = {};
  if (q.value.trim()) query.q = q.value.trim();
  if (c && d) query.duda = d;
  return { path: base + (c || d ? `/${c || d}` : ""), query };
}
const zona = ref<HTMLElement | null>(null);
function irAResultados() {
  nextTick(() => {
    const y = zona.value?.getBoundingClientRect().top ?? 0;
    const calma = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (y < 0 || y > window.innerHeight * 0.6) window.scrollTo({ top: window.scrollY + y - 12, behavior: calma ? "auto" : "smooth" });
  });
}
async function filtrar(c?: string, d?: string) {
  await router.push(ruta(c, d));
  irAResultados();
}
async function limpiar() {
  q.value = "";
  await router.push(base);
}
function sugerir(s: string) {
  q.value = s;
  irAResultados();
}
let reloj: ReturnType<typeof setTimeout> | undefined;
watch(q, () => {
  limite.value = PASO;
  clearTimeout(reloj);
  reloj = setTimeout(() => router.replace(ruta(cartaSlug.value, duda.value?.slug)), 350);
});
watch(() => route.query.q, (v) => {
  if (String(v ?? "") !== q.value.trim()) q.value = String(v ?? "");
});
onBeforeUnmount(() => clearTimeout(reloj));

// ── Resultados ────────────────────────────────────────
const PASO = 24;
const limite = ref(PASO);
watch(slug, () => (limite.value = PASO));
const resultados = computed(() => (activo.value ? filtrarReglas(datos, { q: q.value, carta: cartaSlug.value, duda: duda.value }) : []));
const visibles = computed(() => resultados.value.slice(0, limite.value));
const cuenta = computed(() => t.cuenta(resultados.value.reduce((n, r) => n + r.si.length, 0), resultados.value.length));

const encabezado = computed(() => {
  const partes = [carta.value?.n, duda.value?.n].filter(Boolean).join(": ");
  return partes || (q.value.trim() ? `“${q.value.trim()}”` : "");
});
const enlaceDe = (a: string, c: string[], s: string) => {
  const d = datos.dudas.find((x) => x.s === s);
  return `${SITE.url}${base}/${c[0] ?? d?.slug ?? ""}#${a}`;
};
onMounted(() => {
  const h = decodeURIComponent(location.hash.slice(1));
  if (!h) return;
  const i = resultados.value.findIndex((r) => r.tema.a === h);
  if (i >= limite.value) limite.value = i + 1;
  if (i >= 0) nextTick(() => document.getElementById(h)?.scrollIntoView());
});

// ── Portada ───────────────────────────────────────────
const edicion = ref(datos.ediciones[0].id);
const grilla = computed(() => cartasDe(datos, edicion.value));
// Ilustración: la de la portada o la de la duda. Las páginas de una carta no llevan.
const cabecera = computed(() => {
  if (carta.value) return undefined;
  const a = duda.value ? (props.lang === "es" ? duda.value.slug : duda.value.alt) : "reglas-y-dudas";
  return CABECERAS[a] ? { src: `/cabeceras/${a}`, color: CABECERAS[a] } : undefined;
});
const selector = ref<{ abrir: () => void } | null>(null);

// ── SEO ───────────────────────────────────────────────
const seo = computed(() =>
  carta.value ? t.seoCarta(hermanas.value.length ? `${carta.value.n} (${nombreEd[carta.value.set]}${carta.value.v ? `, ${carta.value.v}` : ""})` : carta.value.n) : duda.value ? t.seoDuda(duda.value.n) : { t: t.seoTitulo, d: t.seoDesc },
);
useSeoMeta({
  title: () => seo.value.t,
  description: () => seo.value.d,
  ogTitle: () => seo.value.t,
  ogDescription: () => seo.value.d,
  twitterTitle: () => seo.value.t,
  twitterDescription: () => seo.value.d,
  ogImage: () => (cabecera.value ? `${SITE.url}${cabecera.value.src}-og.jpg` : undefined),
  twitterImage: () => (cabecera.value ? `${SITE.url}${cabecera.value.src}-og.jpg` : undefined),
  ogLocale: props.lang === "en" ? "en_US" : "es_CL",
});
const pathOtro = computed(() => {
  const s = cartaSlug.value ?? duda.value?.alt;
  return REGLAS_BASE[otra] + (s ? `/${s}` : "");
});
const pathMio = computed(() => base + (slug.value ? `/${slug.value}` : ""));
useHead(() => {
  const urls = { [props.lang]: SITE.url + pathMio.value, [otra]: SITE.url + pathOtro.value };
  return {
    htmlAttrs: { lang: props.lang },
    link: [
      { rel: "alternate", hreflang: "es", href: urls.es, key: "alt-es" },
      { rel: "alternate", hreflang: "en", href: urls.en, key: "alt-en" },
      { rel: "alternate", hreflang: "x-default", href: urls.es, key: "alt-x" },
    ],
    script: slug.value
      ? []
      : [{
          type: "application/ld+json",
          key: "faq",
          innerHTML: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            inLanguage: props.lang,
            mainEntity: t.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          }),
        }],
  };
});
</script>

<template>
  <div class="bg-night text-white" :lang="lang">
    <!-- Buscador -->
    <section class="cabeza" :class="{ 'cabeza--dibujo': cabecera, 'cabeza--portada': !slug }" :style="cabecera && { backgroundColor: cabecera.color }">
      <img
        v-if="cabecera"
        :key="cabecera.src"
        class="dibujo"
        :src="`${cabecera.src}.webp`"
        :srcset="`${cabecera.src}-m.webp 1000w, ${cabecera.src}.webp 1920w`"
        sizes="(min-width: 768px) 1400px, 130vw"
        width="1920"
        height="824"
        alt=""
        fetchpriority="high"
      />
      <span v-else class="stripes absolute left-0 bottom-0 w-[32%] h-[55%] text-white/[0.05]" aria-hidden="true" />
      <div class="relative w-full max-w-[1300px] mx-auto">
        <div class="min-w-0">
          <!-- En la página de una carta o una duda, el título es su nombre -->
          <h1 v-if="duda && !carta" class="cabeza-tit cabeza-tit--duda">{{ duda.n }}</h1>
          <component :is="slug ? 'p' : 'h1'" v-else class="cabeza-tit" :class="{ 'cabeza-tit--chico': slug }">
            <span>{{ t.titulo[0] }}</span> <span>{{ t.titulo[1] }}</span>
          </component>
          <p v-if="!slug" class="mt-5 max-w-[46ch] text-white/85 text-lg leading-relaxed">{{ t.intro }}</p>

          <form role="search" class="mt-7 relative max-w-[680px]" @submit.prevent="irAResultados">
            <label for="buscar-reglas" class="sr-only">{{ t.buscar }}</label>
            <AppIcon name="search" class="absolute left-5 top-1/2 -translate-y-1/2 w-6 h-6 text-night/60 pointer-events-none" />
            <input
              id="buscar-reglas"
              v-model="q"
              type="search"
              class="campo"
              :placeholder="t.ejemplo"
              autocomplete="off"
              autocapitalize="off"
              spellcheck="false"
              enterkeyhint="search"
            />
            <button v-if="q" type="button" class="campo-x" :aria-label="t.borrar" @click="q = ''"><AppIcon name="plus" class="w-5 h-5 rotate-45" /></button>
          </form>

          <div v-if="!slug" class="mt-7">
            <p class="text-white/80">{{ t.probar }}</p>
            <ul class="mt-2.5 flex flex-wrap gap-2 list-none max-w-[680px]">
              <li v-for="s in t.sugerencias" :key="s.q">
                <button type="button" class="sugerencia" @click="sugerir(s.q)">
                  <span v-if="s.c && datos.cartas[s.c]" class="sug-carta" :style="{ backgroundImage: `url(${imagenCarta(datos.cartas[s.c].id)})` }" aria-hidden="true" />
                  <ReglasIconoDuda v-else-if="s.i" :id="s.i" />
                  {{ s.q }}
                </button>
              </li>
            </ul>
          </div>
          <NuxtLink :to="pathOtro" class="idioma"><AppIcon name="language" class="w-5 h-5" /> {{ t.otroIdioma }}</NuxtLink>
        </div>
      </div>
    </section>

    <div ref="zona" class="px-5 sm:px-6 md:px-[6vw]">
    <div class="max-w-[1300px] mx-auto flex flex-col lg:pb-28 lg:grid lg:grid-cols-[272px_minmax(0,1fr)] lg:gap-12">
      <!-- Filtros -->
      <aside class="filtros">
        <div class="filtro">
          <h2 class="filtro-tit">{{ t.porCarta }}</h2>
          <div class="flex gap-2 min-w-0">
            <button type="button" class="boton-carta" @click="selector?.abrir()">
              <img v-if="carta" :src="imagenCarta(carta.id)" alt="" width="320" height="446" class="w-7 h-auto rounded-[3px]" />
              <AppIcon v-else name="cards" class="w-5 h-5 shrink-0" />
              <span v-if="carta" class="min-w-0 leading-tight"><span class="block truncate">{{ carta.n }}</span><span class="block truncate text-sm text-white/60">{{ nombreEd[carta.set] }}</span></span>
              <span v-else class="truncate">{{ t.elegirCarta }}</span>
            </button>
          </div>
        </div>

        <div class="filtro">
          <h2 class="filtro-tit">{{ t.porDuda }}</h2>
          <label class="lg:hidden relative block">
            <span class="sr-only">{{ t.porDuda }}</span>
            <select class="boton-carta appearance-none !pr-9" :value="duda?.slug ?? ''" @change="filtrar(cartaSlug, ($event.target as HTMLSelectElement).value || undefined)">
              <option value="">{{ t.todasDudas }}</option>
              <option v-for="d in datos.dudas" :key="d.id" :value="d.slug">{{ d.n }}</option>
            </select>
            <span class="flecha" aria-hidden="true" />
          </label>
          <ul class="dudas hidden lg:block">
            <li v-for="d in datos.dudas" :key="d.id">
              <NuxtLink
                :to="ruta(cartaSlug, duda?.id === d.id ? undefined : d.slug)"
                class="duda"
                :aria-current="duda?.id === d.id || undefined"
                @click="irAResultados"
              >
                <ReglasIconoDuda :id="d.id" /><span class="flex-1 min-w-0">{{ d.n }}</span><AppIcon v-if="duda?.id === d.id" name="plus" class="w-5 h-5 rotate-45" /><span v-else-if="!carta" class="duda-n">{{ d.q }}</span>
              </NuxtLink>
            </li>
          </ul>
        </div>
      </aside>

      <!-- Resultados -->
      <section v-if="activo" class="pt-8 pb-16 lg:py-14 min-w-0">
        <header class="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 pb-7">
          <div class="min-w-0">
            <component :is="carta ? 'h1' : 'h2'" v-if="carta || !duda" class="mb-2 font-display font-black italic text-[2.6rem] sm:text-[3.4rem] leading-[0.95] break-words">{{ encabezado }}</component>
            <p :class="duda && !carta ? 'text-lg font-medium text-white/85' : 'text-white/65'" aria-live="polite">{{ cuenta }}<template v-if="q.trim() && (carta || duda)">, “{{ q.trim() }}”</template></p>
            <div v-if="carta" class="mt-4 flex flex-wrap items-center gap-x-5 gap-y-3">
              <img :src="logoEdicion(carta.set)" :alt="nombreEd[carta.set]" class="h-12 w-auto rounded-lg bg-white px-2.5 py-1.5" />
              <p v-if="hermanas.length" class="text-white/65">{{ t.otrasEd }}: <template v-for="([s, c], i) in hermanas" :key="s"><template v-if="i">, </template><NuxtLink :to="`${base}/${s}`" class="enlace">{{ nombreEd[c.set] }}<template v-if="c.v"> ({{ c.v }})</template></NuxtLink></template></p>
            </div>
          </div>
          <button type="button" class="quitar" @click="limpiar">{{ t.quitar }}</button>
        </header>

        <ReglasTema
          v-for="(r, i) in visibles"
          :key="r.tema.a"
          :res="r"
          :lang="lang"
          :q="q"
          :cartas="datos.cartas"
          :seccion="datos.secciones[r.tema.s]"
          :ediciones="nombreEd"
          :base="base"
          :enlace="enlaceDe(r.tema.a, r.tema.c, r.tema.s)"
          :prioridad="i < 3"
        />
        <button v-if="resultados.length > limite" type="button" class="btn-outline mt-6 w-full sm:w-auto" @click="limite += PASO">
          {{ t.mas(Math.min(PASO, resultados.length - limite)) }}
        </button>

        <div v-if="!resultados.length" class="py-14 border-t border-white/10">
          <p class="font-display font-extrabold text-3xl">{{ t.vacio }}</p>
          <p class="mt-3 text-white/70 max-w-[50ch]">{{ t.vacioTip }}</p>
        </div>
      </section>

      <!-- Portada -->
      <div v-else class="pt-8 pb-16 lg:py-14 min-w-0 space-y-16 lg:space-y-20">
        <section>
          <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
            <h2 class="titulo">{{ t.porEdicion }}</h2>
            <button type="button" class="quitar" @click="selector?.abrir()">{{ t.verCartas }}</button>
          </div>
          <ul class="ediciones" :aria-label="t.edicion">
            <li v-for="e in datos.ediciones" :key="e.id">
              <button type="button" class="edicion" :aria-pressed="edicion === e.id" :aria-label="e.n" @click="edicion = e.id">
                <img :src="logoEdicion(e.id)" alt="" loading="lazy" decoding="async" />
              </button>
            </li>
          </ul>
          <h3 class="mt-8 mb-5 font-display font-extrabold text-2xl">{{ nombreEd[edicion] }}</h3>
          <ul class="grid grid-cols-3 sm:grid-cols-5 xl:grid-cols-7 gap-x-3 sm:gap-x-4 gap-y-6 list-none">
            <li v-for="[s, c] in grilla" :key="s">
              <NuxtLink :to="`${base}/${s}`" class="destacada" @click="irAResultados">
                <img :src="imagenCarta(c.id)" alt="" width="320" height="446" loading="lazy" decoding="async" />
                <span class="block mt-2.5 font-medium leading-tight">{{ c.n }}</span>
                <span v-if="c.v" class="block mt-0.5 text-sm text-white/80">{{ c.v }}</span>
                <span class="block mt-0.5 text-sm text-white/60">{{ t.nReglas(c.q) }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <!-- En computador esta lista ya está a la izquierda -->
        <section class="lg:hidden">
          <h2 class="titulo mb-6">{{ t.porDuda }}</h2>
          <ul class="grid grid-cols-2 sm:grid-cols-3 gap-2.5 list-none">
            <li v-for="d in datos.dudas" :key="d.id">
              <NuxtLink :to="ruta(undefined, d.slug)" class="ficha" @click="irAResultados">
                <ReglasIconoDuda :id="d.id" />
                <span class="leading-tight font-medium">{{ d.n }}</span>
                <span class="text-sm text-white/60">{{ t.nReglas(d.q) }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>

        <section>
          <h2 class="titulo mb-6">{{ t.rapidas }}</h2>
          <details v-for="f in t.faq" :key="f.q" class="faq">
            <summary><span>{{ f.q }}</span><AppIcon name="plus" class="w-5 h-5 shrink-0" /></summary>
            <p>{{ f.a }} <NuxtLink :to="`${base}/${f.a2}`" class="enlace" @click="irAResultados">{{ datos.cartas[f.a2]?.n ?? datos.dudas.find((d) => d.slug === f.a2)?.n }}</NuxtLink></p>
          </details>
        </section>

        <section class="chile">
          <img src="/afiliados/old-school-santiago.webp" alt="Old School Santiago" width="96" height="96" loading="lazy" class="w-20 h-20 sm:w-24 sm:h-24 object-contain" />
          <div>
            <h2 class="titulo">{{ t.chileTit }}</h2>
            <p class="mt-3 max-w-[56ch] leading-relaxed">{{ t.chileTxt }}</p>
            <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <NuxtLink :to="`${base}/${datos.dudas.find((d) => d.id === 'chile')!.slug}`" class="btn-dark" @click="irAResultados">{{ t.chileBtn }}</NuxtLink>
              <a :href="OSS_URL" target="_blank" rel="noopener" class="font-medium underline underline-offset-4 py-2">{{ t.chileWeb }}</a>
            </div>
          </div>
        </section>
      </div>
    </div>
    </div>

    <section class="bg-ink2 px-5 sm:px-6 md:px-[6vw] py-16 md:py-20">
      <div class="max-w-[1300px] mx-auto grid lg:grid-cols-[250px_minmax(0,1fr)] gap-6 lg:gap-14">
        <h2 class="font-display font-extrabold text-3xl leading-[1.05] text-balance">{{ t.fuenteTit }}</h2>
        <div class="max-w-[68ch] space-y-4 text-white/80 leading-relaxed">
          <p v-for="p in t.fuenteTxt" :key="p">{{ p }}</p>
          <p><a :href="FUENTE" target="_blank" rel="noopener" class="enlace">{{ t.fuenteBtn }}</a></p>
          <p class="text-sm text-white/55">{{ t.legal }}</p>
        </div>
      </div>
    </section>

    <ReglasSelectorCarta ref="selector" :lang="lang" :datos="datos" :actual="cartaSlug" @elegir="(s) => filtrar(s, duda?.slug)" />
  </div>
</template>

<style scoped>
.cabeza { position: relative; overflow: hidden; display: flex; align-items: center; background: var(--indigo); padding: 7rem 1.25rem calc(6vw + 2.5rem); clip-path: polygon(0 0, 100% 0, 100% calc(100% - 6vw), 0 100%); }
/* Con dibujo el corte sube hacia el otro lado, para no cortarles los pies */
.cabeza--dibujo { padding: calc(56vw + 5.25rem) 1.25rem calc(4vw + 2rem); clip-path: polygon(0 0, 100% 0, 100% 100%, 0 calc(100% - 4vw)); }
.dibujo { position: absolute; top: 4.75rem; left: 0; width: 100%; height: 58vw; object-fit: cover; object-position: 100% 50%; mask-image: linear-gradient(to bottom, transparent, #000 14%, #000 78%, transparent); }
@media (min-width: 640px) { .cabeza { padding-inline: 1.5rem; } }
@media (min-width: 768px) {
  .cabeza { padding-inline: 6vw; }
  .cabeza--dibujo { min-height: clamp(400px, 34vw, 600px); padding-block: 8rem calc(4vw + 1.5rem); }
  .cabeza--portada { min-height: clamp(560px, 45vw, 780px); }
  .dibujo { top: auto; bottom: 0; left: auto; right: 0; width: auto; height: 100%; max-height: 37vw; max-width: 100%; object-position: 100% 100%; mask-image: linear-gradient(to right, transparent 6%, #000 46%), linear-gradient(to bottom, transparent, #000 16%); mask-composite: intersect; }
  .cabeza--portada .dibujo { top: 6.25rem; bottom: auto; mask-image: linear-gradient(to right, transparent 6%, #000 46%), linear-gradient(to bottom, transparent, #000 14%, #000 84%, transparent); }
  .cabeza:not(.cabeza--portada) .dibujo { mask-image: linear-gradient(to right, transparent 6%, #000 46%); }
  .cabeza--dibujo form, .cabeza--dibujo p { max-width: min(640px, 40vw); }
  .cabeza--dibujo ul { max-width: min(620px, 40vw); }
}
.cabeza-tit { font-family: "Barlow Condensed", sans-serif; font-weight: 900; font-style: italic; text-transform: uppercase; line-height: 0.86; font-size: clamp(3.4rem, 9vw, 7.5rem); }
.cabeza-tit span { display: block; }
.cabeza-tit--duda { font-size: clamp(2.9rem, 6.2vw, 6rem); max-width: 9.5em; text-wrap: balance; }
@media (min-width: 768px) { .cabeza-tit--duda { max-width: min(9.5em, 46vw); } }
.cabeza-tit--chico { font-size: clamp(2.2rem, 4vw, 3.2rem); }
.cabeza-tit--chico span { display: inline; }
.campo { width: 100%; height: 68px; padding: 0 3.75rem; border-radius: 16px; background: #fff; color: var(--night); font-size: 1.2rem; box-shadow: 0 14px 0 -6px rgba(16, 13, 38, 0.35); }
.campo::placeholder { color: rgba(16, 13, 38, 0.55); }
.campo:focus { outline: 4px solid var(--aqua); outline-offset: 0; }
.campo::-webkit-search-cancel-button { display: none; }
.campo-x { position: absolute; right: 10px; top: 10px; width: 48px; height: 48px; display: grid; place-items: center; color: var(--night); border-radius: 12px; }
.campo-x:hover { background: rgba(16, 13, 38, 0.08); }
.sugerencia { display: inline-flex; align-items: center; gap: 0.6rem; min-height: 46px; padding: 5px 1.05rem 5px 5px; border-radius: 99px; background: var(--night); color: #fff; font-weight: 500; transition: background-color 0.2s, color 0.2s; }
.sugerencia:hover { background: #fff; color: var(--night); }
.sugerencia:active { transform: scale(0.97); }
.sugerencia :deep(.icono) { width: 36px; height: 36px; border-radius: 50%; background: color-mix(in srgb, var(--c) 26%, var(--night)); }
.sug-carta { flex: none; width: 36px; height: 36px; border-radius: 50%; background-size: 175%; background-position: 50% 21%; background-color: var(--panel); }
.idioma { display: inline-flex; align-items: center; gap: 0.5rem; min-height: 44px; margin-top: 0.75rem; color: var(--aqua2); }
.idioma:hover { text-decoration: underline; text-underline-offset: 4px; }

/* Teléfono y tablet: los dos filtros quedan abajo, al alcance del pulgar */
.filtros { order: 2; position: sticky; bottom: 0; z-index: 30; display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; margin: 0 -1.25rem; padding: 0.75rem 1.25rem calc(0.75rem + env(safe-area-inset-bottom)); background: var(--ink2); border-top: 1px solid rgba(255, 255, 255, 0.1); }
.filtro { min-width: 0; }
.filtro-tit { color: rgba(255, 255, 255, 0.65); }
@media (max-width: 1023px) {
  .filtro-tit { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
}
.boton-carta { width: 100%; min-width: 0; height: 52px; display: flex; align-items: center; gap: 0.6rem; padding: 0 0.9rem; border-radius: 12px; background: var(--panel); color: #fff; font-size: 1rem; text-align: left; text-overflow: ellipsis; transition: background-color 0.2s; }
.boton-carta:hover { background: #2c246b; }
.flecha { position: absolute; right: 14px; top: 20px; width: 9px; height: 9px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); pointer-events: none; }
.dudas { list-style: none; padding: 0.4rem; border-radius: 16px; background: var(--ink2); }
.duda { display: flex; gap: 0.7rem; align-items: center; min-height: 44px; padding: 0.3rem 0.75rem 0.3rem 0.35rem; border-radius: 12px; color: rgba(255, 255, 255, 0.85); line-height: 1.2; transition: background-color 0.2s, color 0.2s; }
.duda:hover { background: var(--panel); color: #fff; }
.duda-n { font-size: 0.875rem; color: rgba(255, 255, 255, 0.55); font-variant-numeric: tabular-nums; }
.duda[aria-current] { background: var(--indigo); color: #fff; font-weight: 600; }
.duda[aria-current] :deep(.icono), .duda:hover :deep(.icono), .ficha:active :deep(.icono) { background: var(--c); color: var(--night); }
.ficha { height: 100%; display: flex; flex-direction: column; align-items: flex-start; gap: 0.35rem; padding: 0.85rem; border-radius: 14px; background: var(--ink2); }
.ficha :deep(.icono) { margin-bottom: 0.35rem; }
.ficha:hover { background: var(--panel); }

.titulo { font-family: "Barlow Condensed", sans-serif; font-weight: 900; font-style: italic; font-size: clamp(2.1rem, 4.5vw, 3rem); line-height: 1; text-wrap: balance; }
.quitar { min-height: 44px; padding: 0 1.1rem; border-radius: 99px; border: 1px solid rgba(255, 255, 255, 0.28); }
.quitar:hover { border-color: var(--aqua); color: var(--aqua); }
.ediciones { display: grid; grid-auto-flow: column; grid-template-rows: 1fr; grid-auto-columns: 112px; gap: 0.6rem; overflow-x: auto; list-style: none; margin: 0 -1.25rem; padding: 4px 1.25rem 0.75rem; scroll-snap-type: x proximity; scrollbar-width: thin; scrollbar-color: var(--indigo) transparent; }
.ediciones li { scroll-snap-align: center; }
.edicion { width: 100%; height: 76px; display: grid; place-items: center; padding: 0.6rem; border-radius: 12px; background: #fff; opacity: 0.82; transition: opacity 0.2s, box-shadow 0.2s; }
.edicion img { max-width: 100%; max-height: 54px; width: auto; height: auto; }
.edicion:hover { opacity: 1; }
.edicion[aria-pressed="true"] { opacity: 1; box-shadow: 0 0 0 4px var(--aqua); }
.destacada { display: block; border-radius: 8px; }
.destacada img { width: 100%; height: auto; border-radius: 7px; background: var(--panel); transition: transform 0.25s var(--ease-out); }
.destacada:hover img { transform: translateY(-5px); }
.faq { border-top: 1px solid rgba(255, 255, 255, 0.12); }
.faq:last-of-type { border-bottom: 1px solid rgba(255, 255, 255, 0.12); }
.faq summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: 1.1rem 0; font-size: 1.125rem; font-weight: 500; cursor: pointer; list-style: none; }
.faq summary::-webkit-details-marker { display: none; }
.faq summary svg { color: var(--aqua); transition: transform 0.25s var(--ease-out); }
.faq[open] summary svg { transform: rotate(45deg); }
.faq p { padding: 0 2.5rem 1.4rem 0; max-width: 66ch; line-height: 1.65; color: rgba(255, 255, 255, 0.8); }
.enlace { color: var(--aqua); text-decoration: underline; text-underline-offset: 4px; }
.chile { display: grid; gap: 1.25rem; background: #ffd43b; color: var(--night); padding: 1.75rem; border-radius: 18px; }
.chile :deep(.btn-dark) { white-space: normal; text-align: center; }

button:focus-visible, a:focus-visible, summary:focus-visible, select:focus-visible { outline: 2px solid var(--aqua); outline-offset: 3px; }
.chile a:focus-visible { outline-color: var(--night); }

@media (min-width: 768px) {
  .filtros { margin: 0 -6vw; padding-inline: 6vw; }
}
@media (min-width: 640px) and (max-width: 767px) {
  .filtros { margin: 0 -1.5rem; padding-inline: 1.5rem; }
}
@media (min-width: 640px) {
  .chile { grid-template-columns: auto 1fr; gap: 2rem; padding: 2.5rem; }
}
@media (min-width: 1024px) {
  .ediciones { grid-auto-flow: row; grid-template-rows: none; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); margin: 0; padding: 0; overflow: visible; }
  .filtros { order: 0; display: block; margin: 0 -4px; padding: 3.5rem 4px 2rem; align-self: start; bottom: auto; top: 1.75rem; border: 0; background: none; max-height: calc(100dvh - 1.75rem); overflow-y: auto; scrollbar-width: none; }
  .filtro + .filtro { margin-top: 1.75rem; }
  .filtro-tit { font-family: "Barlow Condensed", sans-serif; font-weight: 800; font-size: 1.35rem; line-height: 1; color: #fff; margin-bottom: 0.8rem; }
}
@media (prefers-reduced-motion: no-preference) {
  .dibujo { animation: entrar 0.7s var(--ease-out) backwards; }
  @keyframes entrar { from { transform: translateX(36px); opacity: 0; } }
}
</style>
