<script setup lang="ts">
import { TOPICS } from "~/data/topics";
import type { ServerPost } from "~/composables/useNews";

// Redacción: los Reporteros escriben noticias; el Dueño además nombra Reporteros.
// Solo en el navegador (routeRules) y sin indexar. El servidor revisa cada permiso.
useHead({ title: "Redacción — NEOTCG", meta: [{ name: "robots", content: "noindex, nofollow" }] });

const account = useAccount();
const { call } = useNews();

type Me = { username: string; can_write: boolean; can_manage: boolean };
type Reporter = { id: string; username: string; added_at: string; posts: number };
type Draft = Pick<ServerPost, "title" | "description" | "image" | "lang" | "topic" | "published"> & { id: number | null; slug: string; body: string };

const me = ref<Me | null>(null);
const gate = ref<"loading" | "signin" | "denied" | "ok">("loading");
const gateMsg = ref("");
const posts = ref<ServerPost[]>([]);
const reporters = ref<Reporter[]>([]);
const draft = ref<Draft | null>(null);
const saved = ref(""); // copia de lo último guardado, para avisar si hay cambios
const tab = ref<"write" | "preview">("write");
const busy = ref(false);
const error = ref("");
const info = ref("");
const newReporter = ref("");
const confirming = ref<string | null>(null); // borrar o quitar: pide un segundo toque

const dirty = computed(() => !!draft.value && JSON.stringify(draft.value) !== saved.value);
const preview = computed(() => renderMarkdown(draft.value?.body ?? "").html);
const TOPIC_CHOICES = TOPICS.filter((t) => t.key !== "neotcg");

onMounted(async () => {
  await account.restore();
  if (!account.token()) return void (gate.value = "signin");
  try {
    me.value = await call<Me>("/me");
    if (!me.value.can_write) {
      gate.value = "denied";
      gateMsg.value = "Tu cuenta no tiene el rango Reportero. Lo asigna el Dueño de NEOTCG.";
      return;
    }
    gate.value = "ok";
    await refresh();
  } catch (e: any) {
    gate.value = e.status === 401 ? "signin" : "denied";
    gateMsg.value = e.message;
  }
});

async function refresh() {
  posts.value = (await call<{ posts: ServerPost[] }>("/mine")).posts;
  if (me.value?.can_manage) reporters.value = (await call<{ reporters: Reporter[] }>("/reporters")).reporters;
}

async function act(fn: () => Promise<string | void>) {
  if (busy.value) return;
  busy.value = true;
  error.value = info.value = "";
  try {
    info.value = (await fn()) || "";
  } catch (e: any) {
    error.value = e.message;
  } finally {
    busy.value = false;
    confirming.value = null;
  }
}

function edit(d: Draft) {
  draft.value = d;
  saved.value = JSON.stringify(d);
  tab.value = "write";
  confirming.value = null;
  window.scrollTo({ top: 0 });
}
const toDraft = (p: ServerPost): Draft => ({
  id: p.id, slug: p.slug, title: p.title, description: p.description, body: p.body ?? "", image: p.image, lang: p.lang, topic: p.topic, published: p.published,
});
const blank = () => edit({ id: null, slug: "", title: "", description: "", body: "", image: "", lang: "es", topic: "tcg", published: false });
const open = (id: number) => act(async () => edit(toDraft((await call<{ post: ServerPost }>(`/post/${id}`)).post)));

const save = (published: boolean) =>
  act(async () => {
    const d = draft.value!;
    const body = { ...d, published };
    const { post } = await call<{ post: ServerPost }>(d.id ? `/post/${d.id}` : "/", d.id ? "PUT" : "POST", body);
    draft.value = toDraft(post);
    saved.value = JSON.stringify(draft.value);
    await refresh();
    return published ? "Publicada. Ya se ve en el blog." : "Borrador guardado. Solo lo ves tú y el Dueño.";
  });

// Primer toque pregunta; el segundo lo hace
function twice(key: string, fn: () => Promise<string | void>) {
  if (confirming.value !== key) return void (confirming.value = key);
  act(fn);
}
const removePost = (id: number) =>
  twice(`post-${id}`, async () => {
    await call(`/post/${id}`, "DELETE");
    draft.value = null;
    await refresh();
    return "Noticia borrada.";
  });
const addReporter = () =>
  act(async () => {
    const r = await call<{ username: string; added: boolean }>("/reporters", "POST", { username: newReporter.value });
    newReporter.value = "";
    await refresh();
    return r.added ? `${r.username} ya es Reportero.` : `${r.username} ya tenía el rango.`;
  });
const removeReporter = (r: Reporter) =>
  twice(`rep-${r.id}`, async () => {
    await call(`/reporters/${r.id}`, "DELETE");
    await refresh();
    return `${r.username} ya no es Reportero. Sus noticias siguen publicadas.`;
  });
function back() {
  if (dirty.value && confirming.value !== "leave") return void (confirming.value = "leave");
  draft.value = null;
  confirming.value = null;
}

// Botones de formato: envuelven la selección o ponen el prefijo de línea
const area = ref<HTMLTextAreaElement | null>(null);
const TOOLS = [
  { label: "Título", a: "\n## ", b: "", sample: "Subtítulo" },
  { label: "Negrita", a: "**", b: "**", sample: "texto" },
  { label: "Cursiva", a: "*", b: "*", sample: "texto" },
  { label: "Lista", a: "\n- ", b: "", sample: "Punto" },
  { label: "Enlace", a: "[", b: "](https://)", sample: "texto del enlace" },
  { label: "Imagen", a: "![", b: "](https://)", sample: "qué se ve" },
  { label: "Cita", a: "\n> ", b: "", sample: "Cita" },
];
async function format(t: (typeof TOOLS)[number]) {
  const el = area.value;
  if (!el || !draft.value) return;
  const { selectionStart: s, selectionEnd: e } = el;
  const text = draft.value.body;
  const mid = text.slice(s, e) || t.sample;
  draft.value.body = text.slice(0, s) + t.a + mid + t.b + text.slice(e);
  await nextTick();
  el.focus();
  el.setSelectionRange(s + t.a.length, s + t.a.length + mid.length);
}

const onUnload = (e: BeforeUnloadEvent) => { if (dirty.value) e.preventDefault(); };
onMounted(() => window.addEventListener("beforeunload", onUnload));
onBeforeUnmount(() => window.removeEventListener("beforeunload", onUnload));
</script>

<template>
  <div class="min-h-screen bg-night text-white px-4 sm:px-6 md:px-[6vw] pt-28 md:pt-32 pb-28">
    <div class="max-w-[1160px] mx-auto">
      <!-- Acceso -->
      <div v-if="gate !== 'ok'" class="max-w-md mx-auto pt-12 text-center">
        <p v-if="gate === 'loading'" class="text-white/60" role="status">Cargando…</p>
        <template v-else>
          <h1 class="font-display font-black italic text-5xl leading-none">Redacción</h1>
          <p class="mt-4 text-white/70 leading-relaxed">{{ gate === "signin" ? "Entra con tu cuenta de Reportero para escribir noticias." : gateMsg }}</p>
          <NuxtLink v-if="gate === 'signin'" to="/entrar?volver=/redaccion" class="btn-primary mt-8">Entrar</NuxtLink>
          <NuxtLink v-else to="/blog" class="btn-outline mt-8">Ir a las noticias</NuxtLink>
        </template>
      </div>

      <template v-else>
        <div aria-live="polite">
          <p v-if="error" class="auth-error mb-6"><AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />{{ error }}</p>
          <p v-if="info" class="auth-info mb-6"><AppIcon name="check" class="w-4 h-4 mt-0.5 shrink-0" />{{ info }}</p>
        </div>

        <!-- Editor -->
        <form v-if="draft" @submit.prevent="save(true)">
          <div class="flex flex-wrap items-center gap-3">
            <button type="button" class="inline-flex items-center gap-2 min-h-[44px] text-white/70 hover:text-white" @click="back">
              <AppIcon name="arrow-left" class="w-4 h-4" /> {{ confirming === "leave" ? "Salir sin guardar los cambios" : "Mis noticias" }}
            </button>
            <NuxtLink v-if="draft.published" :to="`${blogBase(draft.lang)}/${draft.slug}`" target="_blank" class="ml-auto text-aqua underline underline-offset-4">Ver publicada</NuxtLink>
          </div>

          <div class="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
            <div class="min-w-0 space-y-5">
              <div>
                <label for="n-title" class="auth-label">Título</label>
                <input id="n-title" v-model="draft.title" class="auth-field" maxlength="110" required />
              </div>
              <div>
                <label for="n-desc" class="auth-label">Resumen <span class="text-white/50">({{ draft.description.length }}/220) · se ve en Google y al compartir</span></label>
                <textarea id="n-desc" v-model="draft.description" class="auth-field !h-auto py-3" rows="2" maxlength="220" />
              </div>

              <div>
                <div class="flex flex-wrap items-center gap-2 mb-2">
                  <button v-for="t in (['write', 'preview'] as const)" :key="t" type="button" class="h-10 px-4 rounded-full font-display font-bold"
                    :class="tab === t ? 'bg-white text-night' : 'bg-white/[0.07] text-white/80'" :aria-pressed="tab === t" @click="tab = t">
                    {{ t === "write" ? "Escribir" : "Vista previa" }}
                  </button>
                </div>
                <template v-if="tab === 'write'">
                  <div class="flex flex-wrap gap-1.5 mb-2" role="group" aria-label="Formato">
                    <button v-for="t in TOOLS" :key="t.label" type="button" class="h-10 px-3 rounded-lg bg-white/[0.06] text-sm text-white/80 hover:bg-white/15" @click="format(t)">{{ t.label }}</button>
                  </div>
                  <label for="n-body" class="sr-only">Texto de la noticia</label>
                  <textarea id="n-body" ref="area" v-model="draft.body" class="auth-field !h-auto min-h-[420px] py-4 leading-relaxed" maxlength="30000"
                    placeholder="Cuenta la noticia con tus palabras y enlaza la fuente." />
                </template>
                <div v-else class="rounded-xl bg-white/[0.03] p-5 md:p-8 min-h-[420px]">
                  <div v-if="draft.body.trim()" class="post-body prose prose-lg prose-neocaoh max-w-[70ch]"><div v-html="preview" /></div>
                  <p v-else class="text-white/55">Escribe algo para ver cómo queda.</p>
                </div>
              </div>
            </div>

            <div class="space-y-5">
              <BlogPostCover :title="draft.title" :image="draft.image" :topic="draft.topic" class="w-full aspect-[16/10] rounded-2xl" />
              <div>
                <label for="n-image" class="auth-label">Portada (enlace https a una imagen, opcional)</label>
                <input id="n-image" v-model.trim="draft.image" class="auth-field" placeholder="https://" maxlength="400" />
                <p class="mt-2 text-sm text-white/55">Usa solo imágenes tuyas o con permiso.</p>
              </div>
              <div>
                <label for="n-topic" class="auth-label">Tema</label>
                <select id="n-topic" v-model="draft.topic" class="auth-field [&>option]:text-night"><option v-for="t in TOPIC_CHOICES" :key="t.key" :value="t.key">{{ t.es }}</option></select>
              </div>
              <div>
                <label for="n-lang" class="auth-label">Idioma</label>
                <select id="n-lang" v-model="draft.lang" class="auth-field [&>option]:text-night"><option value="es">Español</option><option value="en">English</option></select>
              </div>
              <div class="grid gap-3 pt-2">
                <button type="submit" class="btn-primary w-full" :disabled="busy">{{ busy ? "Guardando…" : draft.published ? "Guardar cambios" : "Publicar" }}</button>
                <button type="button" class="btn-outline w-full" :disabled="busy" @click="save(false)">{{ draft.published ? "Pasar a borrador" : "Guardar borrador" }}</button>
                <button v-if="draft.id" type="button" class="min-h-[44px] text-[#FF9AAC] underline underline-offset-4" :disabled="busy" @click="removePost(draft.id)">
                  {{ confirming === `post-${draft.id}` ? "Toca otra vez para borrarla del todo" : "Borrar noticia" }}
                </button>
              </div>
            </div>
          </div>
        </form>

        <!-- Lista -->
        <template v-else>
          <div class="flex flex-wrap items-end justify-between gap-5">
            <div>
              <h1 class="font-display font-black italic text-5xl md:text-6xl leading-none">Redacción</h1>
              <p class="mt-3 text-white/65">{{ me?.username }} · {{ me?.can_manage ? "Dueño: ves las noticias de todos" : "Reportero" }}</p>
            </div>
            <button type="button" class="btn-primary" @click="blank"><AppIcon name="plus" class="w-4 h-4" /> Nueva noticia</button>
          </div>

          <ul v-if="posts.length" class="mt-10 divide-y divide-white/10 border-y border-white/10 list-none">
            <li v-for="p in posts" :key="p.id">
              <button type="button" class="group w-full flex flex-wrap items-baseline gap-x-4 gap-y-1 py-5 text-left" @click="open(p.id)">
                <span class="font-display font-bold text-2xl leading-tight group-hover:text-aqua transition-colors">{{ p.title }}</span>
                <span class="text-sm" :class="p.published ? 'text-aqua' : 'text-[#FFD43B]'">{{ p.published ? "Publicada" : "Borrador" }}</span>
                <span class="text-sm text-white/55 sm:ml-auto">{{ me?.can_manage ? `${p.author} · ` : "" }}{{ p.lang.toUpperCase() }} · {{ formatNewsDate(chileDay(p.updated_at), "es") }}</span>
              </button>
            </li>
          </ul>
          <p v-else class="mt-10 rounded-2xl bg-white/[0.04] p-8 text-white/65">Aún no hay noticias. Toca «Nueva noticia» para escribir la primera.</p>

          <section v-if="me?.can_manage" class="mt-16" aria-labelledby="rep-title">
            <h2 id="rep-title" class="font-display font-black italic text-4xl leading-none">Reporteros</h2>
            <p class="mt-3 max-w-[60ch] text-white/65 leading-relaxed">
              Pueden escribir y publicar sin revisión previa, y editar solo lo suyo. Reciben el título «Reportero» en el juego. No obtienen permisos de moderación.
            </p>
            <form class="mt-6 flex flex-wrap gap-3 max-w-[560px]" @submit.prevent="addReporter">
              <label for="rep-name" class="sr-only">Nombre del jugador</label>
              <input id="rep-name" v-model="newReporter" class="auth-field !w-auto flex-1 min-w-[200px]" placeholder="Nombre del jugador" required autocomplete="off" />
              <button type="submit" class="btn-primary !py-3" :disabled="busy">Nombrar</button>
            </form>
            <ul class="mt-6 max-w-[560px] divide-y divide-white/10 list-none">
              <li v-for="r in reporters" :key="r.id" class="flex items-center gap-4 py-3">
                <span class="min-w-0 truncate font-medium">{{ r.username }}</span>
                <span class="text-sm text-white/55">{{ r.posts }} {{ r.posts === 1 ? "publicada" : "publicadas" }}</span>
                <button type="button" class="ml-auto min-h-[44px] text-sm text-[#FF9AAC] underline underline-offset-4" :disabled="busy" @click="removeReporter(r)">
                  {{ confirming === `rep-${r.id}` ? "Toca otra vez para quitarlo" : "Quitar rango" }}
                </button>
              </li>
            </ul>
          </section>
        </template>
      </template>
    </div>
  </div>
</template>
