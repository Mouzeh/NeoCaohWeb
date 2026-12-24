// Buscapelea: tablón de peleas, chat global, mensajes y notificaciones push.
// Usa la misma cuenta del juego (useAccount). La conexión en vivo va por el
// WebSocket del juego con BP_AUTH, que NO le quita la sesión al juego abierto.

export type FightPost = {
  id: number;
  user_id: string;
  username: string;
  avatar_id: string;
  format: string;
  format_name: string;
  play_at: number | null;
  note: string;
  status: string;
  created_at: number;
  expires_at: number;
  accepted_by: string | null;
  accepted_name: string | null;
  accepted_avatar: string;
  pact_until: number | null;
  author_in_game: boolean;
  rival_in_game: boolean;
  // Reto directo a un jugador
  target_id?: string | null;
  target_name?: string | null;
  target_avatar?: string;
  // Pelea ya jugada
  played_at?: number | null;
  winner_id?: string | null;
};

export type Person = { id: string; username: string; avatar_id: string };
export type OnlineUser = { user_id: string; username: string; avatar_id: string; role: number; status?: string; status_msg?: string; via?: string };
export type PlayerCard = Person & {
  role: number;
  in_game: boolean;
  in_app: boolean;
  games: { total: number; wins: number };
  h2h: { total: number; mine: number; theirs: number };
  bp: { fights: number; wins: number };
  ranked: { points: number; rank: string; games: number } | null;
  following: boolean;
  pact: boolean;
  blocked: boolean;
};
export type Ranked = Person & { fights: number; wins: number };
export type NewFight = { target?: Person; format?: string };

export const REACTIONS: Record<string, string> = { heart: "❤️", like: "👍", laugh: "😂", angry: "😡", dislike: "👎", poop: "💩" };
export type Reactions = Record<string, { n: number; ids: string[]; names: string[] }>;

export type ChatMsg = {
  id: number;
  user_id: string;
  username: string;
  role: number;
  content: string;
  created_at: string;
  avatar_id: string;
  is_deleted?: number;
  reply?: { id: number; username: string; content: string; deleted: boolean } | null;
  title?: { name?: string; color?: string } | null;
  system?: boolean;
  via?: string | null; // 'bp' = escrito desde Buscapelea
  reactions?: Reactions;
};

export type DmMsg = { id: number; from_id: string; to_id: string; text: string; created_at: string; from_name?: string };

export type Prefs = {
  new_posts: boolean;
  accepted: boolean;
  dm: boolean;
  mention: boolean;
  tourney: boolean;
  challenge: boolean;
  reminder: boolean;
  formats: string[];
  quiet_from: number | null;
  quiet_to: number | null;
};

const DEFAULT_AVATAR = "S2_Pokemon_Trainer_Red";
export const avatarUrl = (id?: string) =>
  `/avatars/${encodeURIComponent((id || DEFAULT_AVATAR).replace("Pokémon", "Pokemon"))}.webp`;

// Fechas SQLite ("2026-11-30 21:00:00", UTC) o ISO → Date
export function parseDate(s: string | number | null | undefined): Date {
  if (s == null) return new Date();
  if (typeof s === "number") return new Date(s * 1000);
  return new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");
}

function b64ToUint8(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

// Una sola conexión para toda la app (compartida por todas las pantallas)
let ws: WebSocket | null = null;
let retry = 0;
let pingTimer: ReturnType<typeof setInterval> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let stopped = false;
let chatVisible = false;
let typingTimer: ReturnType<typeof setTimeout> | null = null;
let lastTyping = 0;
const dmListeners = new Set<(m: DmMsg) => void>();

export function useBuscapelea() {
  const account = useAccount();
  const api = (useRuntimeConfig().public.gameApi as string).replace(/\/$/, "");
  const wsUrl = api.replace(/^http/, "ws");

  const board = useState<{ posts: FightPost[]; pacts: FightPost[]; duels?: FightPost[]; formats: { id: string; name: string }[]; server_time: number }>(
    "bp-board",
    () => ({ posts: [], pacts: [], duels: [], formats: [], server_time: 0 }),
  );
  const chat = useState<ChatMsg[]>("bp-chat", () => []);
  const online = useState("bp-online", () => 0);
  const connected = useState("bp-connected", () => false);
  const typing = useState<string>("bp-typing", () => "");
  const unreadChat = useState("bp-unread-chat", () => 0);
  const unreadDm = useState("bp-unread-dm", () => 0);
  const toast = useState<{ text: string; error?: boolean; at: number } | null>("bp-toast", () => null);

  const people = useState<OnlineUser[]>("bp-people", () => []);
  // Ventanas que se abren desde cualquier pantalla
  const playerOpen = useState<string | null>("bp-player", () => null);
  const newFight = useState<NewFight | null>("bp-new", () => null);
  const matched = useState<FightPost | null>("bp-matched", () => null);

  function notify(text: string, error = false) {
    toast.value = { text, error, at: Date.now() };
  }

  async function call<T>(path: string, opts: { method?: string; body?: object } = {}): Promise<T> {
    try {
      return await $fetch<T>(`${api}/api/buscapelea${path}`, {
        method: (opts.method as any) || "GET",
        body: opts.body,
        headers: { Authorization: `Bearer ${account.token() || ""}` },
      });
    } catch (e: any) {
      const msg = e?.data?.error || (e?.response?.status === 401 ? "Tu sesión expiró. Vuelve a entrar." : "No hay conexión con el servidor");
      throw new Error(msg);
    }
  }

  // ── Tablón ───────────────────────────────────────────────
  async function loadBoard() {
    board.value = await call("/board");
  }
  const createPost = (format: string, play_at: number | null, note: string, target_id?: string) =>
    call<{ post: FightPost }>("/posts", { method: "POST", body: { format, play_at, note, target_id } });
  const rejectPost = (id: number) => call(`/posts/${id}/reject`, { method: "POST" });
  const history = () => call<{ fights: FightPost[] }>("/history").then((x) => x.fights);
  const ranking = () => call<{ players: Ranked[] }>("/ranking").then((x) => x.players);
  const playerCard = (id: string) => call<PlayerCard>(`/player/${encodeURIComponent(id)}`);
  const follow = (id: string, on: boolean) => call<{ following: boolean }>(`/player/${encodeURIComponent(id)}/follow`, { method: "POST", body: { on } });
  const find = (q: string) => call<{ players: Person[] }>(`/find?q=${encodeURIComponent(q)}`).then((x) => x.players);
  const acceptPost = (id: number) => call<{ post: FightPost }>(`/posts/${id}/accept`, { method: "POST" });
  const cancelPost = (id: number) => call(`/posts/${id}/cancel`, { method: "POST" });
  const cancelPact = (id: number) => call(`/pacts/${id}/cancel`, { method: "POST" });

  // ── Mensajes privados ────────────────────────────────────
  const dmList = () => call<{ conversations: any[] }>("/dm");
  const dmThread = (id: string) => call<{ user: { id: string; username: string; avatar_id: string }; messages: DmMsg[] }>(`/dm/${encodeURIComponent(id)}`);
  const dmSend = (id: string, text: string) => call<{ message: DmMsg }>(`/dm/${encodeURIComponent(id)}`, { method: "POST", body: { text } });
  function onDm(fn: (m: DmMsg) => void) {
    dmListeners.add(fn);
    return () => dmListeners.delete(fn);
  }

  // ── Preferencias ─────────────────────────────────────────
  const getPrefs = () => call<Prefs>("/prefs");
  const setPrefs = (p: Partial<Prefs>) => call<Prefs>("/prefs", { method: "PUT", body: p });

  // ── Notificaciones push ──────────────────────────────────
  const pushSupported = () =>
    typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

  // iPhone: solo funcionan con la app instalada en la pantalla de inicio
  const isIos = () => typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = () =>
    typeof window !== "undefined" &&
    (window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true);

  async function registration() {
    return navigator.serviceWorker.register("/buscapelea/sw.js", { scope: "/buscapelea" });
  }

  async function pushState(): Promise<"unsupported" | "denied" | "on" | "off"> {
    if (!pushSupported()) return "unsupported";
    if (Notification.permission === "denied") return "denied";
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    return sub && Notification.permission === "granted" ? "on" : "off";
  }

  async function enablePush() {
    if (!pushSupported()) throw new Error(isIos() ? "En iPhone: instala la app (Compartir → Agregar a inicio) y ábrela desde ahí." : "Este navegador no permite notificaciones");
    const perm = await Notification.requestPermission();
    if (perm !== "granted") throw new Error("Permiso de notificaciones rechazado");
    const { key, enabled } = await call<{ key: string; enabled: boolean }>("/push/key");
    if (!key || !enabled) throw new Error("Las notificaciones aún no están activas en el servidor");
    const reg = await registration();
    await navigator.serviceWorker.ready;
    let sub = await reg.pushManager.getSubscription();
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToUint8(key) });
    await call("/push/subscribe", { method: "POST", body: { subscription: sub.toJSON() } });
  }

  async function disablePush() {
    if (!pushSupported()) return;
    const reg = await registration();
    const sub = await reg.pushManager.getSubscription();
    if (sub) {
      await call("/push/unsubscribe", { method: "POST", body: { endpoint: sub.endpoint } }).catch(() => {});
      await sub.unsubscribe();
    }
  }
  const testPush = () => call("/push/test", { method: "POST" });

  // Al entrar con otra cuenta en el mismo aparato, la suscripción pasa a esa cuenta
  async function resyncPush() {
    try {
      if ((await pushState()) !== "on") return;
      const reg = await registration();
      const sub = await reg.pushManager.getSubscription();
      if (sub) await call("/push/subscribe", { method: "POST", body: { subscription: sub.toJSON() } });
    } catch {}
  }

  // ── WebSocket ────────────────────────────────────────────

  function send(type: string, payload: object = {}) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, payload }));
  }

  function connect() {
    if (typeof window === "undefined" || !account.token()) return;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
    stopped = false;
    ws = new WebSocket(wsUrl);
    ws.onopen = () => {
      retry = 0;
      send("BP_AUTH", { token: account.token() });
    };
    ws.onmessage = (ev) => {
      let m: any;
      try {
        m = JSON.parse(ev.data);
      } catch {
        return;
      }
      handle(m);
    };
    ws.onclose = () => {
      connected.value = false;
      if (pingTimer) clearInterval(pingTimer);
      pingTimer = null;
      if (stopped) return;
      const wait = Math.min(15000, 1000 * 2 ** retry++);
      retryTimer = setTimeout(connect, wait);
    };
    ws.onerror = () => ws?.close();
  }

  function disconnect() {
    stopped = true;
    if (retryTimer) clearTimeout(retryTimer);
    ws?.close();
    ws = null;
  }

  function handle(m: any) {
    switch (m.type) {
      case "BP_AUTH_OK":
        connected.value = true;
        send("CHAT_HISTORY", { channel: "global", limit: 80 });
        pingTimer = setInterval(() => send("PING", {}), 25000);
        loadBoard().catch(() => {});
        break;
      case "BP_AUTH_FAIL":
        stopped = true;
        account.logout();
        navigateTo("/buscapelea/entrar");
        break;
      case "BANNED":
        stopped = true;
        notify(m.reason ? `Cuenta suspendida: ${m.reason}` : "Cuenta suspendida", true);
        break;
      case "CHAT_HISTORY":
        if ((m.channel || "global") === "global") chat.value = (m.messages || []).filter((x: ChatMsg) => !x.is_deleted);
        break;
      case "CHAT_MESSAGE": {
        const msg = m.message as ChatMsg & { channel?: string };
        if ((msg.channel || "global") !== "global") break;
        chat.value = [...chat.value.slice(-199), msg];
        if (!chatVisible && msg.user_id !== account.player.value?.id) unreadChat.value++;
        break;
      }
      case "CHAT_ANNOUNCEMENT":
        chat.value = [
          ...chat.value.slice(-199),
          { ...m.message, id: -Date.now(), user_id: "", role: 9, avatar_id: "", system: true },
        ];
        break;
      case "CHAT_DELETED":
        chat.value = chat.value.filter((x) => x.id !== m.message_id);
        break;
      case "CHAT_CLEARALL":
        if ((m.channel || "global") === "global") chat.value = [];
        break;
      case "CHAT_REACTIONS": {
        const hit = chat.value.find((x) => x.id === m.message_id);
        if (hit) hit.reactions = m.reactions || {};
        break;
      }
      case "CHAT_ONLINE_USERS":
        people.value = m.users || [];
        break;
      case "CHAT_ONLINE_COUNT":
        online.value = m.count || 0;
        break;
      case "CHAT_TYPING":
        if ((m.channel || "global") !== "global") break;
        typing.value = m.username;
        if (typingTimer) clearTimeout(typingTimer);
        typingTimer = setTimeout(() => (typing.value = ""), 3000);
        break;
      case "CHAT_MUTED":
        notify("Estás silenciado en el chat", true);
        break;
      case "CHAT_BLOCKED":
      case "ERROR":
        if (m.message) notify(m.message, true);
        break;
      case "CHAT_MENTION":
        notify(`${m.from} te mencionó en el chat`);
        break;
      case "BP_BOARD_CHANGED":
        loadBoard().catch(() => {});
        break;
      case "BP_PACT":
        if (m.post) celebrate(m.post);
        loadBoard().catch(() => {});
        break;
      case "BP_DUEL":
        notify(`¡${m.post?.username} te retó! Responde en Peleas.`);
        buzz();
        break;
      case "BP_DUEL_REJECTED":
        notify(`${m.by} no puede pelear ahora`);
        break;
      case "BP_DM": {
        const msg = m.message as DmMsg;
        for (const fn of dmListeners) fn(msg);
        if (msg.from_id !== account.player.value?.id) unreadDm.value++;
        break;
      }
    }
  }

  const buzz = () => {
    try {
      navigator.vibrate?.([80, 50, 140]);
    } catch {}
  };
  // La pelea quedó pactada: cartel a pantalla completa
  function celebrate(post: FightPost) {
    matched.value = post;
    buzz();
  }
  const react = (message_id: number, kind: string) => send("CHAT_REACT", { message_id, kind });
  const refreshPeople = () => send("CHAT_GET_ONLINE_USERS");

  function sendChat(content: string, reply_to?: number | null) {
    const text = content.trim();
    if (!text) return false;
    if (!connected.value) {
      notify("Sin conexión: reintentando…", true);
      connect();
      return false;
    }
    send("CHAT_GLOBAL", { content: text, channel: "global", reply_to: reply_to || undefined });
    return true;
  }
  function sendTyping() {
    if (Date.now() - lastTyping < 2500) return;
    lastTyping = Date.now();
    send("CHAT_TYPING", { channel: "global" });
  }
  function setChatVisible(v: boolean) {
    chatVisible = v;
    if (v) unreadChat.value = 0;
  }

  return {
    account,
    board,
    chat,
    online,
    connected,
    typing,
    unreadChat,
    unreadDm,
    toast,
    notify,
    people,
    playerOpen,
    newFight,
    matched,
    celebrate,
    react,
    refreshPeople,
    rejectPost,
    history,
    ranking,
    playerCard,
    follow,
    find,
    loadBoard,
    createPost,
    acceptPost,
    cancelPost,
    cancelPact,
    dmList,
    dmThread,
    dmSend,
    onDm,
    getPrefs,
    setPrefs,
    pushSupported,
    pushState,
    enablePush,
    disablePush,
    testPush,
    resyncPush,
    isIos,
    isStandalone,
    registration,
    connect,
    disconnect,
    sendChat,
    sendTyping,
    setChatVisible,
  };
}

// ── Ayudas de pantalla ─────────────────────────────────────
export const clockText = (u: number) => new Date(u * 1000).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

export function whenText(p: FightPost, now = Date.now() / 1000) {
  if (!p.play_at) return "Ahora";
  const mins = Math.round((p.play_at - now) / 60);
  if (mins <= 0) return "Ya es la hora";
  const day = new Date(p.play_at * 1000).getDate() !== new Date().getDate() ? "Mañana" : "Hoy";
  return mins < 60 ? `En ${mins} min` : `${day} a las ${clockText(p.play_at)}`;
}

export function agoText(unix: number, now = Date.now() / 1000) {
  const m = Math.max(0, Math.round((now - unix) / 60));
  if (m < 1) return "recién";
  if (m < 60) return `hace ${m} min`;
  if (m < 1440) return `hace ${Math.floor(m / 60)} h`;
  const d = Math.floor(m / 1440);
  return d === 1 ? "ayer" : `hace ${d} días`;
}

export function rivalOf(p: FightPost, me?: string) {
  return p.user_id === me
    ? { id: p.accepted_by!, name: p.accepted_name || "?", avatar: p.accepted_avatar, inGame: p.rival_in_game }
    : { id: p.user_id, name: p.username, avatar: p.avatar_id, inGame: p.author_in_game };
}

// «Jugar»: en Android abre el juego instalado a través del APK de Buscapelea
// (LaunchGameActivity, buscapelea://jugar). Sin ese APK, Chrome usa la versión web.
export function usePlayLink() {
  const android = ref(false);
  onMounted(() => (android.value = /Android/i.test(navigator.userAgent)));
  const web = "https://www.neotcg.cl/play";
  return computed(() =>
    android.value
      ? { href: `intent://jugar#Intent;scheme=buscapelea;package=cl.neotcg.buscapelea;S.browser_fallback_url=${encodeURIComponent(web)};end` }
      : { href: "/play", target: "_blank", rel: "noopener" },
  );
}

// El botón «atrás» de Android (y Escape) cierra la ventana abierta en vez de salir de la app
export function useBackClose(open: () => boolean, close: () => void) {
  let w: any = null;
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
  const stop = () => {
    w?.destroy();
    w = null;
    window.removeEventListener("keydown", onKey);
  };
  const sync = (v: boolean) => {
    if (typeof window === "undefined") return;
    stop();
    if (!v) return;
    const CW = (window as any).CloseWatcher;
    if (CW) {
      w = new CW();
      w.onclose = close;
    } else window.addEventListener("keydown", onKey);
  };
  onMounted(() => watch(open, sync, { immediate: true }));
  onBeforeUnmount(stop);
}
