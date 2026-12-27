<script setup lang="ts">
import { imagenCarta, trozos, type CartaRegla, type Resultado } from "~/composables/useReglas";
import { REGLAS_TXT } from "~/data/reglas-textos";

const props = defineProps<{
  res: Resultado;
  lang: "es" | "en";
  q: string;
  cartas: Record<string, CartaRegla>;
  seccion: string;
  ediciones: Record<string, string>;
  base: string;
  enlace: string;
  prioridad?: boolean;
}>();

const t = REGLAS_TXT[props.lang];
const abierto = ref(false);
const fuentes = ref(false);
const copiado = ref(false);

// Al abrir se respeta el orden original de las reglas del tema
const visibles = computed(() => (abierto.value ? props.res.tema.r : props.res.si));
const principal = computed(() => props.cartas[props.res.tema.c[0]]);

let reloj: ReturnType<typeof setTimeout> | undefined;
async function copiar() {
  try {
    await navigator.clipboard.writeText(props.enlace);
    copiado.value = true;
    clearTimeout(reloj);
    reloj = setTimeout(() => (copiado.value = false), 2000);
  } catch {
    window.location.href = props.enlace; // sin permiso: al menos queda en la barra
  }
}
onBeforeUnmount(() => clearTimeout(reloj));
</script>

<template>
  <article :id="res.tema.a" class="tema">
    <component
      :is="principal ? resolveComponent('NuxtLink') : 'span'"
      :to="principal ? `${base}/${res.tema.c[0]}` : undefined"
      class="tema-carta"
      :class="{ 'tema-carta--vacia': !principal }"
      :aria-hidden="principal ? undefined : true"
      :aria-label="principal && `${principal.n}, ${ediciones[principal.set]}`"
    >
      <img
        v-if="principal"
        :src="imagenCarta(principal.id)"
        alt=""
        width="320"
        height="446"
        :loading="prioridad ? 'eager' : 'lazy'"
        decoding="async"
      />
      <AppIcon v-else name="cards" class="w-6 h-6" />
    </component>

    <div class="min-w-0">
      <h3 class="font-display font-extrabold text-[1.75rem] sm:text-[2rem] leading-none text-balance">
        <template v-for="(z, i) in trozos(res.tema.t, q)" :key="i"><mark v-if="z.m">{{ z.t }}</mark><template v-else>{{ z.t }}</template></template>
      </h3>
      <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.95rem] text-white/60">
        <span>{{ seccion }}</span>
        <NuxtLink v-for="c in res.tema.c" :key="c" :to="`${base}/${c}`" class="tema-link">{{ cartas[c]?.n }} <span class="text-white/55">({{ ediciones[cartas[c]?.set] }}{{ cartas[c]?.v ? `, ${cartas[c].v}` : "" }})</span></NuxtLink>
      </p>

      <ul class="mt-5 space-y-4 list-none">
        <li v-for="r in visibles" :key="r.x" class="regla" :class="{ 'regla--resto': abierto && !res.si.includes(r) }">
          <p>
            <template v-for="(z, i) in trozos(r.x, q)" :key="i"><mark v-if="z.m">{{ z.t }}</mark><template v-else>{{ z.t }}</template></template>
          </p>
          <p v-if="fuentes" class="mt-1.5 text-sm leading-relaxed text-aqua2/80">{{ r.f.join("; ") }}</p>
        </li>
      </ul>

      <div class="mt-4 -ml-3 flex flex-wrap gap-x-1">
        <button v-if="res.no.length" type="button" class="tema-btn" :aria-expanded="abierto" @click="abierto = !abierto">
          {{ abierto ? t.menos : t.otras(res.no.length, res.tema.t) }}
        </button>
        <button type="button" class="tema-btn" :aria-expanded="fuentes" @click="fuentes = !fuentes">
          {{ fuentes ? t.ocultarFuentes : t.fuentes }}
        </button>
        <button type="button" class="tema-btn" @click="copiar">
          <span aria-live="polite">{{ copiado ? t.copiado : t.enlace }}</span>
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.tema {
  display: grid;
  grid-template-columns: 64px minmax(0, 1fr);
  gap: 1rem;
  padding: 2rem 0;
  border-top: 1px solid rgba(255, 255, 255, 0.1);
  scroll-margin-top: 9rem;
}
.tema:target { box-shadow: -14px 0 0 -10px var(--aqua); }
.tema-carta { display: block; align-self: start; border-radius: 5px; }
.tema-carta img { width: 100%; height: auto; border-radius: 5px; background: var(--panel); }
.tema-carta--vacia { display: grid; place-items: center; aspect-ratio: 320 / 446; background: var(--panel); color: var(--indigo2); }
.tema-link { color: var(--aqua); text-underline-offset: 4px; padding: 0.15rem 0; }
.tema-link:hover { text-decoration: underline; }
.regla { position: relative; padding-left: 1.15rem; max-width: 68ch; line-height: 1.65; font-size: 1.0625rem; color: rgba(255, 255, 255, 0.9); overflow-wrap: anywhere; }
.regla::before { content: ""; position: absolute; left: 0; top: 0.62em; width: 6px; height: 6px; background: var(--aqua); transform: skewX(-18deg); }
.regla--resto { color: rgba(255, 255, 255, 0.62); }
.regla--resto::before { background: var(--indigo2); }
.tema-btn { min-height: 44px; padding: 0 0.75rem; border-radius: 8px; font-size: 0.95rem; color: rgba(255, 255, 255, 0.7); text-align: left; transition: color 0.2s, background-color 0.2s; }
.tema-btn:hover { color: #fff; background: rgba(255, 255, 255, 0.07); }
.tema-btn:focus-visible, .tema-link:focus-visible, .tema-carta:focus-visible { outline: 2px solid var(--aqua); outline-offset: 3px; }
mark { background: rgba(95, 227, 210, 0.24); color: inherit; border-radius: 3px; padding: 0 0.1em; }
@media (min-width: 640px) {
  .tema { grid-template-columns: 116px minmax(0, 1fr); gap: 1.75rem; padding: 2.5rem 0; }
}
</style>
