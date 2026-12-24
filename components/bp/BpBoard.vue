<script setup lang="ts">
import type { FightPost } from "~/composables/useBuscapelea";

const props = defineProps<{ highlight?: number | null }>();
const emit = defineEmits<{ (e: "dm", id: string): void; (e: "players"): void }>();
const bp = useBuscapelea();
const play = usePlayLink();
const me = computed(() => bp.account.player.value?.id);

const now = ref(Date.now() / 1000);
let tick: ReturnType<typeof setInterval> | null = null;
onMounted(() => (tick = setInterval(() => (now.value = Date.now() / 1000), 15000)));
onBeforeUnmount(() => tick && clearInterval(tick));

const posts = computed(() => bp.board.value.posts);
const pacts = computed(() => bp.board.value.pacts);
const duelsIn = computed(() => (bp.board.value.duels || []).filter((d) => d.target_id === me.value));
const duelsOut = computed(() => (bp.board.value.duels || []).filter((d) => d.user_id === me.value));
const myPost = computed(() => posts.value.find((p) => p.user_id === me.value));
const others = computed(() => posts.value.filter((p) => p.user_id !== me.value));

// Filtro por formato: sólo los que tienen búsquedas
const only = ref("");
const inUse = computed(() => bp.board.value.formats.map((f) => ({ ...f, n: others.value.filter((p) => p.format === f.id).length })).filter((f) => f.n));
const shown = computed(() => (inUse.value.some((f) => f.id === only.value) ? others.value.filter((p) => p.format === only.value) : others.value));

const online = computed(() => bp.people.value.filter((u) => u.user_id !== me.value).slice(0, 20));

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
const accept = (p: FightPost) => act(p.id, async () => bp.celebrate((await bp.acceptPost(p.id)).post));
const reject = (p: FightPost) => act(p.id, () => bp.rejectPost(p.id), "Reto rechazado");
const cancel = (p: FightPost) => act(p.id, () => bp.cancelPost(p.id), p.target_id ? "Reto cancelado" : "Búsqueda cancelada");
const cancelPact = (p: FightPost) => act(p.id, () => bp.cancelPact(p.id), "Pelea cancelada");
const asking = ref<number | null>(null); // confirmar antes de cancelar un pacto

const QUICK = ["¡Ya estoy en el juego!", "Llego en 5 minutos", "¿La dejamos para más tarde?"];
const quick = (p: FightPost, t: string) => act(p.id, () => bp.dmSend(rivalOf(p, me.value).id, t), `Enviado a ${rivalOf(p, me.value).name}`);

async function share(p: FightPost) {
  const url = `https://www.neotcg.cl/buscapelea?post=${p.id}`;
  const text = `Busco pelea en NEOTCG: ${p.format_name}, ${whenText(p).toLowerCase()}. ¿Quién se atreve?`;
  try {
    if (navigator.share) await navigator.share({ title: "Buscapelea", text, url });
    else {
      await navigator.clipboard.writeText(`${text} ${url}`);
      bp.notify("Enlace copiado");
    }
  } catch {}
}

// ── Peleas jugadas ─────────────────────────────────────────
const past = ref<FightPost[]>([]);
const loadPast = () => bp.history().then((r) => (past.value = r)).catch(() => {});
onMounted(loadPast);
watch(() => pacts.value.length, loadPast);
const outcome = (p: FightPost) => (!p.winner_id ? null : p.winner_id === me.value);
const rematch = (p: FightPost) => {
  const v = rivalOf(p, me.value);
  bp.newFight.value = { target: { id: v.id, username: v.name, avatar_id: v.avatar }, format: p.format };
};

// Llegó desde una notificación: se resalta la búsqueda
const flash = ref<number | null>(null);
watch(
  () => [props.highlight, posts.value.length, bp.board.value.duels?.length] as const,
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
  <div class="space-y-7 px-4 pb-8 pt-4">
    <!-- Peleas pactadas -->
    <article v-for="p in pacts" :key="p.id" class="bp-pact">
      <BpPoster :post="p" />
      <div class="p-4">
        <p class="flex items-center gap-2" :class="rivalOf(p, me).inGame ? 'text-[color:var(--bp-green)]' : 'text-white/75'">
          <span class="bp-dot" :class="rivalOf(p, me).inGame ? 'bg-[color:var(--bp-green)]' : 'bg-white/40'" />
          {{ rivalOf(p, me).name }} {{ rivalOf(p, me).inGame ? "ya está en el juego" : "aún no abre el juego" }}
        </p>
        <a v-bind="play" class="bp-btn bp-btn-yellow mt-3 w-full !py-3.5 !text-xl">Abrir el juego</a>
        <div class="bp-hscroll mt-3">
          <button v-for="t in QUICK" :key="t" class="bp-pill flex-none !text-[0.85rem]" :disabled="busy === p.id" @click="quick(p, t)">{{ t }}</button>
        </div>
        <div v-if="asking !== p.id" class="mt-3 grid grid-cols-2 gap-2">
          <button class="bp-btn bp-btn-ghost" @click="emit('dm', rivalOf(p, me).id)">Escribir</button>
          <button class="bp-btn bp-btn-ghost" @click="asking = p.id">Cancelar pelea</button>
        </div>
        <div v-else class="mt-3">
          <p class="mb-2 text-sm text-white/75">¿Cancelar la pelea? Le avisaremos a {{ rivalOf(p, me).name }}.</p>
          <div class="grid grid-cols-2 gap-2">
            <button class="bp-btn bp-btn-ghost" @click="asking = null">No, mantenerla</button>
            <button class="bp-btn bp-btn-red" :disabled="busy === p.id" @click="asking = null; cancelPact(p)">Sí, cancelar</button>
          </div>
        </div>
      </div>
    </article>

    <!-- Me retaron -->
    <article v-for="p in duelsIn" :id="`post-${p.id}`" :key="p.id" class="bp-duel" :class="{ 'bp-flash': flash === p.id }">
      <div class="flex items-center gap-3">
        <button :aria-label="`Ver a ${p.username}`" @click="bp.playerOpen.value = p.user_id"><BpAvatar :id="p.avatar_id" :size="60" ring="#fff" /></button>
        <div class="min-w-0 flex-1">
          <h2 class="bp-title !text-[1.6rem]">{{ p.username }} te reta</h2>
          <p class="text-white/90">{{ p.format_name }}, {{ whenText(p, now).toLowerCase() }}</p>
        </div>
      </div>
      <p v-if="p.note" class="mt-2 break-words">«{{ p.note }}»</p>
      <div class="mt-3 grid grid-cols-[1fr_2fr] gap-2">
        <button class="bp-btn bp-btn-ghost" :disabled="busy === p.id" @click="reject(p)">Ahora no</button>
        <button class="bp-btn bp-btn-yellow" :disabled="busy === p.id" @click="accept(p)">Aceptar reto</button>
      </div>
    </article>

    <!-- Mi búsqueda o publicar -->
    <article v-if="myPost" :id="`post-${myPost.id}`" class="bp-mine">
      <div class="flex items-center gap-4">
        <span class="bp-radar" aria-hidden="true" />
        <div class="min-w-0 flex-1">
          <h2 class="bp-title !text-[1.6rem]">Buscando rival</h2>
          <p class="text-white/80">{{ myPost.format_name }}, {{ whenText(myPost, now).toLowerCase() }}</p>
        </div>
      </div>
      <p v-if="myPost.note" class="mt-3 break-words">«{{ myPost.note }}»</p>
      <p class="mt-3 text-sm text-white/70">Puedes cerrar la app: te llega un aviso cuando alguien acepte.</p>
      <div class="mt-3 grid grid-cols-2 gap-2">
        <button class="bp-btn bp-btn-ghost" @click="share(myPost)">Compartir</button>
        <button class="bp-btn bp-btn-ghost" :disabled="busy === myPost.id" @click="cancel(myPost)">Cancelar</button>
      </div>
    </article>
    <button v-else class="bp-cta" @click="bp.newFight.value = {}">
      <span><b>Busco pelea</b><small>Publícalo y avisamos a los demás</small></span>
      <img src="/buscapelea/icons/emblem-256.png" alt="" width="84" height="84" />
    </button>

    <!-- Retos que envié -->
    <ul v-if="duelsOut.length" class="bp-rows">
      <li v-for="p in duelsOut" :key="p.id">
        <button class="who" @click="bp.playerOpen.value = p.target_id!">
          <BpAvatar :id="p.target_avatar" :size="44" />
          <span class="min-w-0"><strong>Retaste a {{ p.target_name }}</strong><small>Esperando respuesta</small></span>
        </button>
        <button class="bp-btn bp-btn-ghost" :disabled="busy === p.id" @click="cancel(p)">Cancelar</button>
      </li>
    </ul>

    <!-- Conectados -->
    <section v-if="online.length">
      <div class="mb-3 flex items-baseline justify-between">
        <h2 class="bp-h2">Reta a alguien</h2>
        <button class="text-sm text-[color:var(--bp-yellow)] underline underline-offset-4" @click="emit('players')">Ver a todos</button>
      </div>
      <div class="bp-hscroll">
        <button v-for="u in online" :key="u.user_id" class="bp-face" @click="bp.playerOpen.value = u.user_id">
          <BpAvatar :id="u.avatar_id" :size="58" :ring="u.via === 'bp' ? 'rgba(255,255,255,.25)' : 'var(--bp-green)'" />
          <span>{{ u.username }}</span>
        </button>
      </div>
    </section>

    <!-- Búsquedas abiertas -->
    <section>
      <h2 class="bp-h2 mb-3">Buscan pelea</h2>
      <div v-if="inUse.length > 1" class="bp-hscroll mb-3">
        <button class="bp-pill flex-none" :class="{ on: shown.length === others.length }" @click="only = ''">Todos</button>
        <button v-for="f in inUse" :key="f.id" class="bp-pill flex-none" :class="{ on: only === f.id }" @click="only = f.id">{{ f.name }} ({{ f.n }})</button>
      </div>
      <p v-if="!others.length" class="bp-empty">Nadie está buscando ahora. Publica la tuya o reta a alguien conectado.</p>
      <TransitionGroup name="bp-list" tag="div" class="space-y-2.5">
        <article v-for="p in shown" :id="`post-${p.id}`" :key="p.id" class="bp-post" :class="{ 'bp-flash': flash === p.id }">
          <button :aria-label="`Ver a ${p.username}`" @click="bp.playerOpen.value = p.user_id">
            <BpAvatar :id="p.avatar_id" :size="54" :ring="p.author_in_game ? 'var(--bp-green)' : ''" />
          </button>
          <div class="min-w-0 flex-1">
            <p class="truncate font-display text-[1.3rem] font-extrabold leading-tight">{{ p.username }}</p>
            <p class="text-[0.92rem] text-white/80">{{ p.format_name }}</p>
            <p class="text-[0.92rem]" :class="p.play_at ? 'text-white/80' : 'font-semibold text-[color:var(--bp-yellow)]'">{{ whenText(p, now) }}</p>
          </div>
          <button class="bp-btn bp-btn-green self-center" :disabled="busy === p.id" @click="accept(p)">{{ busy === p.id ? "…" : "Aceptar" }}</button>
          <p v-if="p.note" class="w-full break-words text-[0.95rem] text-white/85">«{{ p.note }}»</p>
        </article>
      </TransitionGroup>
    </section>

    <!-- Peleas jugadas -->
    <section v-if="past.length">
      <h2 class="bp-h2 mb-3">Tus últimas peleas</h2>
      <ul class="bp-rows">
        <li v-for="p in past" :key="p.id">
          <button class="who" @click="bp.playerOpen.value = rivalOf(p, me).id">
            <BpAvatar :id="rivalOf(p, me).avatar" :size="44" />
            <span class="min-w-0">
              <strong>{{ outcome(p) === null ? "Contra" : outcome(p) ? "Le ganaste a" : "Perdiste con" }} {{ rivalOf(p, me).name }}</strong>
              <small>{{ p.format_name }}, {{ agoText(p.played_at!, now) }}</small>
            </span>
          </button>
          <button class="bp-btn bp-btn-ghost" @click="rematch(p)">Revancha</button>
        </li>
      </ul>
    </section>
  </div>
</template>
