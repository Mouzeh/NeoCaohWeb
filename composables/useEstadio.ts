// Hipódromo Rapidash: habla con /api/estadio del servidor del juego (caoh-tcg.fly.dev).
// El estado se ve sin cuenta; apostar pide sesión (el mismo token de useAccount).

export type EstHorse = {
  id: string; name: string; vel: number; acc: number; res: number; tem: number;
  style: "P" | "M" | "R"; style_name: string; dist: string; track: string;
  trait: string; trait_name: string; trait_note: string; rival: string | null; bio: string;
  gate: number; color: string; shiny: boolean; mood: string | null; mood_name: string | null;
  form: number[]; chance: number; top3: number; ml_odds: number; odds: number | null; place_odds: number | null;
  bet_win: number; bet_place: number;
};
export type EstTicket = { kind: "win" | "place" | "exacta"; sel: string; amount: number; payout: number; packs: number };
export type EstPayout = {
  win: { total: number; net: number; hits: number; dividend: number | null; carry_out: number } | null;
  place: { total: number; net: number; hits: number; carry_out: number } | null;
  exacta: { total: number; net: number; hits: number; dividend: number | null; carry_out: number } | null;
  shiny_won: boolean; paid: number; packs: number;
  winners: { username: string; won: number; bet: number; packs: number }[];
};
export type EstRace = {
  id: number; day: string; extra: boolean; status: "open" | "running" | "done" | "cancelled";
  close_at: number; lock_at: number; mood_at: number; start_at: number | null;
  dist: string; dist_name: string; meters: number; track: string; track_name: string;
  rain_p: number; rain: boolean | null; shiny: string | null; seed_hash: string; seed: string | null;
  tip: { horse: string; line: string } | null;
  pools: { win: number; place: number; exacta: number; bettors: number };
  carry: { win: number; place: number; exacta: number };
  field: EstHorse[];
  result?: { order: string[]; times: Record<string, number> } | null;
  payout?: EstPayout | null;
  mine?: EstTicket[];
};
export type EstReplay = {
  frames: { dt: number; pos: number[][]; st: number[][] };
  events: { t: number; h: string; k: string }[];
  duration: number; distance: number;
};
export type EstState = {
  now: number; active: boolean; races: EstRace[]; last: EstRace | null; next_regular: number | null; schedule: string;
  rules: {
    min: number; max: number; step: number; take: number; lock_min: number; min_return: number;
    pack_min: Record<string, number>; packs: Record<string, number>; longshot: number; pack_cap: number; shiny_chance: number;
  };
  kinds: Record<string, string>;
  traits: Record<string, { name: string; note: string }>;
  moods: Record<string, { name: string; note: string }>;
  tipster: string;
  me: { coins: number; tickets: number; bet: number; won: number; net: number; packs: number; hits: number } | null;
};
export type EstHistory = {
  id: number; day: string; extra: boolean; dist: string; track: string; rain: boolean; shiny: string | null;
  podium: { id: string; name: string }[]; win_dividend: number | null; pool: number; paid: number;
};
export type EstRank = { username: string; avatar_id: string | null; net: number; bet: number; hits: number; tickets: number; packs: number; best: number | null };

export function useEstadio() {
  const api = useRuntimeConfig().public.gameApi as string;
  const account = useAccount();
  const state = useState<EstState | null>("estadio-state", () => null);
  const skew = useState("estadio-skew", () => 0);   // hora del servidor − hora local
  const error = ref("");

  const headers = () => {
    const t = account.token();
    return t ? { Authorization: `Bearer ${t}` } : undefined;
  };
  const errText = (e: any) =>
    e?.data?.error ?? (e?.response?.status === 401 ? "Tu sesión expiró. Vuelve a entrar." : "No hay conexión con el hipódromo. Inténtalo de nuevo.");

  function take(s: EstState) {
    skew.value = s.now - Date.now();
    state.value = s;
    if (account.player.value && s.me) account.player.value = { ...account.player.value, coins: s.me.coins };
  }

  async function load() {
    try {
      take(await $fetch<EstState>(`${api}/api/estadio`, { headers: headers() }));
      error.value = "";
    } catch (e) {
      error.value = errText(e);
    }
  }

  async function post(path: string, body: object) {
    const r = await $fetch<{ state: EstState }>(`${api}/api/estadio${path}`, { method: "POST", body, headers: headers() }).catch((e) => {
      throw new Error(errText(e));
    });
    take(r.state);
  }

  return {
    state,
    error,
    load,
    serverNow: () => Date.now() + skew.value,
    bet: (race_id: number, kind: string, sel: string | string[], amount: number) => post("/bet", { race_id, kind, sel, amount }),
    cancel: (race_id: number, kind: string) => post("/bet/cancel", { race_id, kind }),
    replay: (id: number) => $fetch<{ race: EstRace; replay: EstReplay }>(`${api}/api/estadio/race/${id}`, { headers: headers() }),
    history: () => $fetch<{ races: EstHistory[] }>(`${api}/api/estadio/history`).then((r) => r.races),
    ranking: () => $fetch<{ ranking: EstRank[] }>(`${api}/api/estadio/ranking`).then((r) => r.ranking),
  };
}
