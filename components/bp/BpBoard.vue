<script setup lang="ts">
import type { FightPost } from "~/composables/useBuscapelea";

const props = defineProps<{ highlight?: number | null; openNew?: boolean }>();
const emit = defineEmits<{ (e: "dm", id: string): void }>();
const bp = useBuscapelea();
const me = computed(() => bp.account.player.value?.id);

const now = ref(Math.floor(Date.now() / 1000));
let tick: ReturnType<typeof setInterval> | null = null;
onMounted(() => (tick = setInterval(() => (now.value = Math.floor(Date.now() / 1000)), 15000)));
onBeforeUnmount(() => tick && clearInterval(tick));

const posts = computed(() => bp.board.value.posts);
const pacts = computed(() => bp.board.value.pacts);
const myPost = computed(() => posts.value.find((p) => p.user_id === me.value));
const others = computed(() => posts.value.filter((p) => p.user_id !== me.value));

const busy = ref<number | null>(null);
async function act(id: number, fn: () => Promise<unknown>, ok?: string) {
  busy.value = id;
  try {
    await fn();
    if (ok) bp.notify(ok);
    await bp.loadBoard();
  } catch (e: any) {
    bp.notify(e.message, true);
    bp.loadBoard().catch(() => {});
  } finally {
    busy.value = null;
  }
}
const accept = (p: FightPost) => act(p.id, () => bp.acceptPost(p.id), `¡Pelea pactada con ${p.username}! Abre el juego para jugarla.`);
const cancel = (p: FightPost) => act(p.id, () => bp.cancelPost(p.id), "Búsqueda cancelada");
const cancelPact = (p: FightPost) => act(p.id, () => bp.cancelPact(p.id), "Pelea cancelada");

// ── Formato de horas ───────────────────────────────────────
const hhmm = (u: number) => new Date(u * 1000).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function whenText(p: FightPost) {
  if (!p.play_at) return "AHORA";
  const mins = Math.round((p.play_at - now.value) / 60);
  if (mins <= 0) return "YA";
  const day = new Date(p.play_at * 1000).getDate() !== new Date().getDate() ? "mañana " : "";
  return mins < 60 ? `en ${mins} min` : `${day}${hhmm(p.play_at)}`;
}
function ago(p: FightPost) {
  const m = Math.max(0, Math.round((now.value - p.created_at) / 60));
  return m < 1 ? "recién" : m < 60 ? `hace ${m} min` : `hace ${Math.floor(m / 60)} h`;
}
// «Jugar»: en Android abre el juego instalado a través del APK de Buscapelea
// (LaunchGameActivity, buscapelea://jugar). Sin ese APK, Chrome usa la versión web.
const isAndroid = ref(false);
onMounted(() => (isAndroid.value = /Android/i.test(navigator.userAgent)));
const WEB_GAME = "https://www.neotcg.cl/play";
const playHref = computed(() =>
  isAndroid.value
    ? `intent://jugar#Intent;scheme=buscapelea;package=cl.neotcg.buscapelea;S.browser_fallback_url=${encodeURIComponent(WEB_GAME)};end`
    : "/play",
);

const rivalOf = (p: FightPost) =>
  p.user_id === me.value
    ? { id: p.accepted_by!, name: p.accepted_name!, avatar: p.accepted_avatar, inGame: p.rival_in_game }
    : { id: p.user_id, name: p.username, avatar: p.avatar_id, inGame: p.author_in_game };

// ── Nueva búsqueda ─────────────────────────────────────────
const sheet = ref(false);
const fFormat = ref("base_neo");
const fWhen = ref<"now" | "at">("now");
const fTime = ref("");
const fNote = ref("");
const sending = ref(false);

function openSheet() {
  try {
    fFormat.value = localStorage.getItem("bp_format") || "base_neo";
  } catch {}
  const d = new Date(Date.now() + 60 * 60 * 1000);
  fTime.value = `${String(d.getHours()).padStart(2, "0")}:00`;
  sheet.value = true;
}
watch(() => props.openNew, (v) => v && openSheet(), { immediate: true });

// Próxima vez que el reloj marque esa hora (hoy o mañana)
function nextAt(t: string) {
  const [h, m] = t.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() < Date.now() - 60000) d.setDate(d.getDate() + 1);
  return Math.floor(d.getTime() / 1000);
}
async function publish() {
  sending.value = true;
  try {
    const at = fWhen.value === "at" && fTime.value ? nextAt(fTime.value) : null;
    await bp.createPost(fFormat.value, at, fNote.value);
    try {
      localStorage.setItem("bp_format", fFormat.value);
    } catch {}
    fNote.value = "";
    sheet.value = false;
    bp.notify("¡Publicado! Te avisamos cuando alguien acepte.");
    await bp.loadBoard();
  } catch (e: any) {
    bp.notify(e.message, true);
  } finally {
    sending.value = false;
  }
}

// Llegó desde una notificación: se resalta la búsqueda
const flash = ref<number | null>(null);
watch(
  () => [props.highlight, posts.value.length] as const,
  async ([id]) => {
    if (!id) return;
    flash.value = id;
    await nextTick();
    document.getElementById(`post-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setTimeout(() => (flash.value = null), 2500);
  },
  { immediate: true },
);
</script>

<template>
  <div class="space-y-6 pb-28">
    <!-- Peleas pactadas -->
    <section v-if="pacts.length" class="space-y-3">
      <h2 class="bp-h2">Tus peleas pactadas</h2>
      <article v-for="p in pacts" :key="p.id" class="bp-pact">
        <div class="flex items-center gap-3">
          <BpAvatar :id="rivalOf(p).avatar" :size="52" ring="#FFD43B" />
          <div class="min-w-0 flex-1">
            <p class="font-display text-[1.35rem] font-extrabold uppercase leading-none tracking-wide">vs {{ rivalOf(p).name }}</p>
            <p class="mt-1 text-sm text-white/70">{{ p.format_name }} · {{ whenText(p) }}</p>
          </div>
        </div>
        <p class="mt-3 flex items-center gap-2 text-[0.9rem]" :class="rivalOf(p).inGame ? 'text-[#5BF08A]' : 'text-white/60'">
          <span class="bp-dot" :class="rivalOf(p).inGame ? 'bg-[#5BF08A]' : 'bg-white/30'" />
          {{ rivalOf(p).inGame ? `${rivalOf(p).name} está en el juego ahora` : `${rivalOf(p).name} aún no abre el juego` }}
        </p>
        <p class="mt-2 text-[0.85rem] leading-snug text-white/60">
          Abre NEOTCG: te aparece «¡Pelea pactada!» y lo desafías con un toque.
        </p>
        <div class="mt-4 flex gap-2">
          <a :href="playHref" :target="isAndroid ? undefined : '_blank'" rel="noopener" class="bp-btn bp-btn-yellow flex-1 whitespace-nowrap"><BpIcon name="gamepad" :size="18" /> Jugar</a>
          <button class="bp-btn bp-btn-ghost" @click="emit('dm', rivalOf(p).id)"><BpIcon name="mail" :size="18" /></button>
          <button class="bp-btn bp-btn-ghost" :disabled="busy === p.id" @click="cancelPact(p)">Cancelar</button>
        </div>
      </article>
    </section>

    <!-- Mi búsqueda / publicar -->
    <section>
      <article v-if="myPost" :id="`post-${myPost.id}`" class="bp-mine">
        <div class="flex items-center justify-between gap-3">
          <div>
            <p class="bp-kicker">Tu búsqueda</p>
            <p class="font-display text-2xl font-extrabold uppercase leading-none">{{ myPost.format_name }} · {{ whenText(myPost) }}</p>
            <p v-if="myPost.note" class="mt-1 text-sm text-white/70">“{{ myPost.note }}”</p>
          </div>
          <span class="bp-radar" aria-hidden="true" />
        </div>
        <p class="mt-3 text-sm text-white/70">Esperando rival… Te llega una notificación cuando alguien acepte.</p>
        <button class="bp-btn bp-btn-ghost mt-4 w-full" :disabled="busy === myPost.id" @click="cancel(myPost)">Cancelar búsqueda</button>
      </article>
      <button v-else class="bp-cta" @click="openSheet">
        <span class="bp-cta-icon"><BpIcon name="swords" :size="30" /></span>
        <span class="text-left">
          <span class="block font-display text-[1.9rem] font-black uppercase italic leading-none tracking-wide">Busco pelea</span>
          <span class="mt-1 block text-[0.9rem] font-medium text-white/80">Avisa a todos que quieres jugar</span>
        </span>
      </button>
    </section>

    <!-- Búsquedas abiertas -->
    <section class="space-y-3">
      <div class="flex items-baseline justify-between">
        <h2 class="bp-h2">Buscan pelea</h2>
        <span class="font-mono text-xs text-white/50">{{ others.length }} abiertas</span>
      </div>
      <p v-if="!others.length" class="bp-empty">
        Nadie está buscando ahora mismo.<br />Publica la tuya y le llega un aviso a todos.
      </p>
      <TransitionGroup name="bp-list" tag="div" class="space-y-3">
        <article v-for="p in others" :id="`post-${p.id}`" :key="p.id" class="bp-post" :class="{ 'bp-flash': flash === p.id }">
          <BpAvatar :id="p.avatar_id" :size="48" />
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2">
              <p class="truncate font-display text-[1.2rem] font-extrabold leading-none">{{ p.username }}</p>
              <span v-if="p.author_in_game" class="bp-chip-live">EN JUEGO</span>
            </div>
            <p class="mt-1 text-[0.85rem] text-white/70">
              <span class="font-semibold text-white">{{ p.format_name }}</span> ·
              <span :class="p.play_at ? '' : 'font-bold text-[#FFD43B]'">{{ whenText(p) }}</span>
              · {{ ago(p) }}
            </p>
            <p v-if="p.note" class="mt-1 break-words text-[0.9rem] text-white/80">“{{ p.note }}”</p>
          </div>
          <button class="bp-btn bp-btn-green self-center" :disabled="busy === p.id" @click="accept(p)">
            {{ busy === p.id ? "…" : "Aceptar" }}
          </button>
        </article>
      </TransitionGroup>
    </section>

    <!-- Hoja: nueva búsqueda -->
    <Transition name="bp-sheet">
      <div v-if="sheet" class="fixed inset-0 z-50 flex items-end bg-black/60" @click.self="sheet = false">
        <form class="bp-sheet" @submit.prevent="publish">
          <div class="mb-4 flex items-center justify-between">
            <h3 class="font-display text-[1.7rem] font-black uppercase italic">Busco pelea</h3>
            <button type="button" class="p-2 text-white/70" aria-label="Cerrar" @click="sheet = false"><BpIcon name="x" /></button>
          </div>
          <p class="bp-label">Formato</p>
          <div class="flex flex-wrap gap-2">
            <button v-for="f in bp.board.value.formats" :key="f.id" type="button" class="bp-pill" :class="{ on: fFormat === f.id }" @click="fFormat = f.id">
              {{ f.name }}
            </button>
          </div>
          <p class="bp-label mt-5">¿Cuándo?</p>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" class="bp-pill py-3" :class="{ on: fWhen === 'now' }" @click="fWhen = 'now'">Ahora</button>
            <button type="button" class="bp-pill py-3" :class="{ on: fWhen === 'at' }" @click="fWhen = 'at'">A una hora</button>
          </div>
          <input v-if="fWhen === 'at'" v-model="fTime" type="time" class="bp-input mt-2" required />
          <p class="bp-label mt-5">Nota <span class="normal-case tracking-normal text-white/40">(opcional)</span></p>
          <input v-model="fNote" maxlength="120" class="bp-input" placeholder="Ej: mazo de agua, bo3, tranqui…" />
          <button class="bp-btn bp-btn-yellow mt-6 w-full py-4 text-lg" :disabled="sending">
            <BpIcon name="swords" :size="20" /> {{ sending ? "Publicando…" : "Publicar y avisar" }}
          </button>
          <p class="mt-3 text-center text-xs text-white/50">Partida casual privada. La búsqueda dura 30 min (o hasta 30 min después de la hora).</p>
        </form>
      </div>
    </Transition>
  </div>
</template>
