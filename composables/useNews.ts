import type { Lang } from "~/data/topics";

// Noticias: junta las notas del repositorio (content/) con las que publican los
// Reporteros en el servidor del juego (/api/news). Si el servidor no responde,
// el blog sigue funcionando con las primeras.

export type NewsCard = {
  _path: string; title: string; description?: string; date: string;
  topic?: string; tag?: string; image?: string; author?: string; order?: number; alt?: string;
  cover?: { word: string; tone?: string; art?: string | string[] };
};
export type ServerPost = {
  id: number; slug: string; lang: Lang; topic: string; title: string; description: string; body?: string;
  image: string; published: boolean; created_at: string; updated_at: string; published_at: string | null; author: string;
};

export const CARD_FIELDS = ["_path", "title", "description", "date", "topic", "tag", "image", "cover", "order", "alt"];
/** Foto puesta en public/noticias con el nombre de la nota (o el de su versión en el otro idioma) */
export const photoOf = (photos: Record<string, string>, p: { _path: string; alt?: string }) =>
  [p._path, p.alt].map((x) => x && photos[x.split("/").pop()!]).find(Boolean) || undefined;
export const blogBase = (lang: Lang) => (lang === "en" ? "/en/blog" : "/blog");

// El servidor guarda en UTC; la fecha que se muestra es la de Chile
export const chileDay = (utc: string) =>
  new Date(`${utc.replace(" ", "T")}Z`).toLocaleDateString("en-CA", { timeZone: "America/Santiago" });

export const toCard = (p: ServerPost): NewsCard => ({
  _path: `${blogBase(p.lang)}/${p.slug}`,
  title: p.title,
  description: p.description,
  date: chileDay(p.published_at ?? p.created_at),
  topic: p.topic,
  image: p.image || undefined,
  author: p.author,
});

const byDate = (a: NewsCard, b: NewsCard) => 
  a.date < b.date ? 1 : a.date > b.date ? -1 : (a.order ?? 0) - (b.order ?? 0);
const contentQuery = (lang: Lang) => (lang === "en" ? queryContent("en", "blog") : queryContent("blog"));

export function useNews() {
  const api = useRuntimeConfig().public.gameApi as string;
  const account = useAccount();

  const photos = (useAppConfig().newsPhotos ?? {}) as Record<string, string>;

  const fetchPublished = (lang: Lang) =>
    $fetch<{ posts: ServerPost[] }>(`${api}/api/news`, { query: { lang }, timeout: 2500, retry: 0 })
      .then((r) => (r.posts ?? []).map(toCard))
      .catch(() => [] as NewsCard[]);

  async function list(lang: Lang): Promise<NewsCard[]> {
    const [local, remote] = await Promise.all([
      contentQuery(lang).only(CARD_FIELDS as any).find() as unknown as Promise<NewsCard[]>,
      fetchPublished(lang),
    ]);
    const paths = new Set(local.map((p) => p._path));
    for (const p of local) p.image ||= photoOf(photos, p);
    return [...local, ...remote.filter((p) => !paths.has(p._path))].sort(byDate);
  }

  const read = (slug: string) =>
    $fetch<{ post: ServerPost }>(`${api}/api/news/read/${encodeURIComponent(slug)}`, { timeout: 4000, retry: 0 })
      .then((r) => r.post)
      .catch(() => null);

  // Redacción: con la sesión del jugador; el servidor revisa el permiso en cada pedido
  async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
    const token = account.token();
    if (!token) throw Object.assign(new Error("Inicia sesión para escribir noticias."), { status: 401 });
    try {
      return await $fetch<T>(`${api}/api/news${path}`, { method: method as any, body: body as any, headers: { Authorization: `Bearer ${token}` } });
    } catch (e: any) {
      const status = e?.response?.status ?? e?.statusCode;
      throw Object.assign(new Error(e?.data?.error ?? (status ? "El servidor no pudo hacerlo." : "Sin conexión con el servidor.")), { status });
    }
  }

  return { list, read, call };
}
