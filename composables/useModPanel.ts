// Panel mod (neotcg.cl/mod): habla con /api/mod-panel del servidor del juego.
// El token es el mismo de la cuenta (useAccount); el servidor revisa el rol en
// cada pedido, así que nada de lo que se ve aquí sirve sin permisos reales.

export type PackCard = {
  id: string; img: string; rarity: string; number: number | null; name: string;
  weight: number; per_pack: number; one_in: number | null;
};
export type PackOdds = { group: string; label: string; holo: number; base_holo: number | null; cards: PackCard[] };
export type TierCard = {
  id: string; img: string; number: number; name: string; rarity: string; type: string;
  pokemon_type: string; stage: number | string | null; base: number; power: number;
  tier_power?: number;
};
export type TierExplain = {
  tier: string; base_tier: string; avg: number;
  counted: { id: string; power: number; name?: string; img?: string }[];
  thresholds: [string, number][];
};

export const MP_TIER_ORDER = ["C", "B", "A", "S", "SS"] as const;
export const MP_TIER_COLOR: Record<string, string> = {
  SS: "#FF4F6D", S: "#FFD43B", A: "#5FE3D2", B: "#7A68F2", C: "#9A94C4",
};
export const MP_CARD_CDN = "https://play.neotcg.cl/cards";
export const cardImg = (id: string) => `${MP_CARD_CDN}/${encodeURIComponent(id)}.webp`;
// Si el CDN no tiene la imagen: copia local (cartas clásicas) y luego nada
export function onCardImgError(e: Event, id: string) {
  const img = e.target as HTMLImageElement;
  if (!img.dataset.fallback) {
    img.dataset.fallback = "1";
    img.src = `/frames/cartas-clasicas/${encodeURIComponent(id)}.webp`;
  } else img.style.visibility = "hidden";
}

export function useModPanel() {
  const api = useRuntimeConfig().public.gameApi as string;
  const account = useAccount();

  async function call<T>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
    const token = account.token();
    if (!token) throw Object.assign(new Error("Inicia sesión para usar el panel."), { status: 401 });
    try {
      return await $fetch<T>(`${api}/api/mod-panel${path}`, {
        method: (opts.method ?? "GET") as any,
        body: opts.body as any,
        headers: { Authorization: `Bearer ${token}` },
      });
    } catch (e: any) {
      const status = e?.response?.status ?? e?.statusCode;
      const msg = e?.data?.error ?? (status === 429 ? "Demasiados pedidos seguidos. Espera un minuto." : status ? "El servidor no pudo hacerlo." : "Sin conexión con el servidor.");
      throw Object.assign(new Error(msg), { status });
    }
  }

  // Borrador de poderes compartido entre Tiers y el Simulador (no se guarda hasta publicar)
  const powerDraft = useState<Record<string, number>>("mod-power-draft", () => ({}));

  return { call, powerDraft };
}
