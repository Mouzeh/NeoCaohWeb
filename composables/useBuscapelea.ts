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
};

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
};

export type DmMsg = { id: number; from_id: string; to_id: string; text: string; created_at: string; from_name?: string };

export type Prefs = {
  new_posts: boolean;
  accepted: boolean;
  dm: boolean;
  mention: boolean;
  tourney: boolean;
  formats: string[];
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

  const board = useState<{ posts: FightPost[]; pacts: FightPost[]; formats: { id: string; name: string }[]; server_time: number }>(
    "bp-board",
    () => ({ posts: [], pacts: [], formats: [], server_time: 0 }),
  );
  const chat = useState<ChatMsg[]>("bp-chat", () => []);
  const online = useState("bp-online", () => 0);
  const connected = useState("bp-connected", () => false);
  const typing = useState<string>("bp-typing", () => "");
  const unreadChat = useState("bp-unread-chat", () => 0);
  const unreadDm = useState("bp-unread-dm", () => 0);
  const toast = useState<{ text: string; error?: boolean; at: number } | null>("bp-toast", () => null);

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
  const createPost = (format: string, play_at: number | null, note: string) =>
    call<{ post: FightPost }>("/posts", { method: "POST", body: { format, play_at, note } });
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
        notify(`¡${m.post?.accepted_name} aceptó tu pelea! Abre el juego para desafiarlo.`);
        loadBoard().catch(() => {});
        break;
      case "BP_DM": {
        const msg = m.message as DmMsg;
        for (const fn of dmListeners) fn(msg);
        if (msg.from_id !== account.player.value?.id) unreadDm.value++;
        break;
      }
    }
  }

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
