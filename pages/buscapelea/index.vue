<script setup lang="ts">
import "~/assets/css/buscapelea.css";

definePageMeta({ layout: false });
useBpHead("Buscapelea — NEOTCG");

type Tab = "peleas" | "jugadores" | "chat" | "dm" | "ajustes";
const bp = useBuscapelea();
const route = useRoute();
const router = useRouter();

const tab = ref<Tab>("peleas");
const highlight = ref<number | null>(null);
const dmOpen = ref<string | null>(null);
const ready = ref(false);

// Parámetros de las notificaciones: ?post= ?pact= ?dm= ?tab= ?nueva=1
function applyQuery(q: Record<string, any>) {
  if (q.post) {
    tab.value = "peleas";
    highlight.value = Number(q.post) || null;
  }
  if (q.pact) tab.value = "peleas";
  if (q.dm) {
    tab.value = "dm";
    dmOpen.value = String(q.dm);
  }
  if (q.tab === "chat") tab.value = "chat";
  if (q.nueva) {
    tab.value = "peleas";
    bp.newFight.value = {};
  }
  if (Object.keys(q).some((k) => k !== "source")) router.replace({ query: {} });
}

// Instalar (Android/Chrome)
const installEvt = ref<any>(null);
async function install() {
  if (!installEvt.value) return;
  installEvt.value.prompt();
  await installEvt.value.userChoice.catch(() => null);
  installEvt.value = null;
}

// Banner para activar notificaciones (una vez por sesión)
const pushBanner = ref(false);

function onSwMessage(ev: MessageEvent) {
  if (ev.data?.type === "open" && ev.data.url) {
    const u = new URL(ev.data.url);
    applyQuery(Object.fromEntries(u.searchParams));
  }
}
function onVisible() {
  if (document.visibilityState === "visible") {
    bp.connect();
    bp.loadBoard().catch(() => {});
  }
}

onMounted(async () => {
  await bp.account.restore();
  if (!bp.account.player.value) {
    navigateTo({ path: "/buscapelea/entrar", query: route.query });
    return;
  }
  ready.value = true;
  applyQuery(route.query);
  bp.connect();
  bp.loadBoard().catch((e) => bp.notify(e.message, true));
  bp.resyncPush();
  if ("serviceWorker" in navigator) {
    bp.registration().catch(() => {});
    navigator.serviceWorker.addEventListener("message", onSwMessage);
  }
  window.addEventListener("beforeinstallprompt", (e: any) => {
    e.preventDefault();
    installEvt.value = e;
  });
  document.addEventListener("visibilitychange", onVisible);
  const st = await bp.pushState().catch(() => "unsupported");
  let dismissed = false;
  try {
    dismissed = sessionStorage.getItem("bp_push_dismiss") === "1";
  } catch {}
  pushBanner.value = st === "off" && !dismissed;
});
onBeforeUnmount(() => {
  document.removeEventListener("visibilitychange", onVisible);
  if ("serviceWorker" in navigator) navigator.serviceWorker.removeEventListener("message", onSwMessage);
});

async function enablePushFromBanner() {
  try {
    await bp.enablePush();
    pushBanner.value = false;
    bp.notify("¡Notificaciones activadas!");
  } catch (e: any) {
    bp.notify(e.message, true);
  }
}
function dismissBanner() {
  pushBanner.value = false;
  try {
    sessionStorage.setItem("bp_push_dismiss", "1");
  } catch {}
}

function goDm(id: string) {
  dmOpen.value = id;
  tab.value = "dm";
}
useBackClose(() => tab.value === "dm" && !!dmOpen.value, () => (dmOpen.value = null));
watch(tab, (t) => {
  if (t !== "dm") dmOpen.value = null;
});

function logout() {
  bp.disablePush().catch(() => {});
  bp.disconnect();
  bp.account.logout();
  navigateTo("/buscapelea/entrar");
}

// Aviso flotante
const toastShown = ref<{ text: string; error?: boolean } | null>(null);
let toastTimer: ReturnType<typeof setTimeout> | null = null;
watch(bp.toast, (t) => {
  if (!t) return;
  toastShown.value = t;
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastShown.value = null), 3800);
});

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "peleas", label: "Peleas", icon: "swords" },
  { id: "jugadores", label: "Jugadores", icon: "users" },
  { id: "chat", label: "Chat", icon: "chat" },
  { id: "dm", label: "Mensajes", icon: "mail" },
];
const badge = (t: Tab) =>
  t === "chat" ? bp.unreadChat.value : t === "dm" ? bp.unreadDm.value : t === "peleas" ? bp.board.value.pacts.length + (bp.board.value.duels || []).filter((d) => d.target_id === bp.account.player.value?.id).length : 0;
</script>

<template>
  <div class="bp-app">
    <header class="bp-header">
      <img src="/buscapelea/icons/logo-96.png" alt="" width="36" height="36" class="h-9 w-9" />
      <div>
        <h1 class="font-display text-[1.75rem] font-black italic leading-[0.9]">Buscapelea</h1>
        <p class="flex items-center gap-1.5 text-[0.8rem] text-white/75" role="status">
          <span class="bp-dot" :class="bp.connected.value ? 'bg-[color:var(--bp-green)]' : 'animate-pulse bg-[color:var(--bp-red)]'" />
          {{ bp.connected.value ? `${bp.online.value} en línea` : "Conectando…" }}
        </p>
      </div>
      <button v-if="ready" class="bp-me ml-auto" :class="{ on: tab === 'ajustes' }" aria-label="Tu cuenta y ajustes" @click="tab = tab === 'ajustes' ? 'peleas' : 'ajustes'">
        <BpAvatar :id="bp.account.player.value?.avatar_id" :size="40" />
        <BpIcon name="gear" :size="16" />
      </button>
    </header>

    <div v-if="pushBanner && ready" class="bp-push-banner">
      <BpIcon name="bell" />
      <p class="flex-1 text-sm leading-snug"><strong>Activa las notificaciones</strong> para enterarte cuando alguien busque pelea.</p>
      <button class="bp-btn bp-btn-yellow !px-3 !py-2 text-sm" @click="enablePushFromBanner">Activar</button>
      <button class="p-1 text-white/60" aria-label="Ahora no" @click="dismissBanner"><BpIcon name="x" :size="18" /></button>
    </div>

    <main class="bp-main" :class="{ 'is-fill': tab === 'chat' || (tab === 'dm' && dmOpen) }">
      <template v-if="ready">
        <BpBoard v-show="tab === 'peleas'" :highlight="highlight" @dm="goDm" @players="tab = 'jugadores'" />
        <BpPlayers v-if="tab === 'jugadores'" />
        <BpChat v-if="tab === 'chat'" />
        <BpDms v-if="tab === 'dm'" :open-id="dmOpen" @open-thread="dmOpen = $event" @close-thread="dmOpen = null" />
        <BpSettings v-if="tab === 'ajustes'" :can-install="!!installEvt" @install="install" @logout="logout" />
      </template>
      <div v-else class="flex h-full items-center justify-center"><span class="bp-radar" /></div>
    </main>

    <nav v-if="!(tab === 'dm' && dmOpen)" class="bp-tabs">
      <button v-for="t in TABS" :key="t.id" :class="{ on: tab === t.id }" :aria-current="tab === t.id ? 'page' : undefined" @click="tab = t.id">
        <span class="relative">
          <BpIcon :name="t.icon" :size="24" />
          <span v-if="badge(t.id) && tab !== t.id" class="bp-badge">{{ badge(t.id) > 9 ? "9+" : badge(t.id) }}</span>
        </span>
        <span>{{ t.label }}</span>
      </button>
    </nav>

    <template v-if="ready">
      <BpPlayerSheet @dm="goDm" />
      <BpNewFight />
      <BpMatched @dm="goDm" />
    </template>

    <Transition name="bp-toast">
      <div v-if="toastShown" class="bp-toast" :class="{ error: toastShown.error }" role="status">{{ toastShown.text }}</div>
    </Transition>
  </div>
</template>
