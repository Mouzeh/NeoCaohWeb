import { serverQueryContent } from "#content/server";
import { SITE } from "~/data/site";

// Páginas fijas + posts del blog + mazos públicos de la comunidad.
// Los mazos privados no salen (el servidor del juego no los lista).
const STATIC_PAGES: { path: string; priority: string; changefreq: string }[] = [
  { path: "/", priority: "1.0", changefreq: "daily" },
  { path: "/en", priority: "0.9", changefreq: "weekly" },
  { path: "/play", priority: "0.9", changefreq: "weekly" },
  { path: "/descargar", priority: "0.9", changefreq: "weekly" },
  { path: "/cartas", priority: "0.8", changefreq: "weekly" },
  { path: "/mazos", priority: "0.8", changefreq: "daily" },
  { path: "/ranking", priority: "0.7", changefreq: "daily" },
  { path: "/estadio", priority: "0.7", changefreq: "daily" },
  { path: "/jugadores", priority: "0.6", changefreq: "daily" },
  { path: "/blog", priority: "0.7", changefreq: "weekly" },
  { path: "/registro", priority: "0.6", changefreq: "monthly" },
  { path: "/donar", priority: "0.4", changefreq: "monthly" },
  { path: "/contacto", priority: "0.4", changefreq: "monthly" },
  { path: "/terminos", priority: "0.2", changefreq: "yearly" },
  { path: "/privacidad", priority: "0.2", changefreq: "yearly" },
  { path: "/cookies", priority: "0.2", changefreq: "yearly" },
];

// Versiones por idioma (hreflang)
const ALTERNATES: Record<string, { es: string; en: string }> = {
  "/": { es: "/", en: "/en" },
  "/en": { es: "/", en: "/en" },
};

type Url = { loc: string; lastmod?: string; priority?: string; changefreq?: string; alt?: { es: string; en: string } };

const isoDate = (s?: string) => {
  if (!s) return undefined;
  const d = new Date(s.includes("T") ? s : s.replace(" ", "T") + "Z");
  return isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10);
};

export default defineEventHandler(async (event) => {
  const posts = await serverQueryContent(event, "blog").only(["_path", "date"]).find();

  const api = useRuntimeConfig().public.gameApi as string;
  const decks = await $fetch<{ decks: { code: string; updated_at: string }[] }>(`${api}/api/community-decks/sitemap`, {
    timeout: 5000,
  })
    .then((r) => r.decks)
    .catch(() => []);

  const urls: Url[] = [
    ...STATIC_PAGES.map((p) => ({ loc: SITE.url + p.path, priority: p.priority, changefreq: p.changefreq, alt: ALTERNATES[p.path] })),
    ...posts.map((p) => ({ loc: SITE.url + p._path, lastmod: isoDate(p.date), priority: "0.6", changefreq: "monthly" })),
    ...decks.map((d) => ({ loc: `${SITE.url}/mazos/${d.code}`, lastmod: isoDate(d.updated_at), priority: "0.5", changefreq: "weekly" })),
  ];

  const body = urls
    .map((u) => {
      const alt = u.alt
        ? `\n    <xhtml:link rel="alternate" hreflang="es" href="${SITE.url + u.alt.es}"/>` +
          `\n    <xhtml:link rel="alternate" hreflang="en" href="${SITE.url + u.alt.en}"/>` +
          `\n    <xhtml:link rel="alternate" hreflang="x-default" href="${SITE.url + u.alt.es}"/>`
        : "";
      return (
        `  <url>\n    <loc>${u.loc}</loc>` +
        (u.lastmod ? `\n    <lastmod>${u.lastmod}</lastmod>` : "") +
        (u.changefreq ? `\n    <changefreq>${u.changefreq}</changefreq>` : "") +
        (u.priority ? `\n    <priority>${u.priority}</priority>` : "") +
        alt +
        `\n  </url>`
      );
    })
    .join("\n");

  setHeader(event, "content-type", "application/xml; charset=utf-8");
  setHeader(event, "cache-control", "public, max-age=3600, stale-while-revalidate=86400");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${body}\n</urlset>\n`;
});
