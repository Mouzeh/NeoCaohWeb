import { existsSync, readdirSync } from "node:fs";
// Fotos de portada de public/noticias: { slug: "/noticias/slug.webp" }
const newsPhotos = Object.fromEntries(
  (existsSync("public/noticias") ? readdirSync("public/noticias") : [])
    .filter((f) => /\.(webp|jpe?g|png)$/i.test(f))
    .map((f) => [f.replace(/\.\w+$/, ""), `/noticias/${f}`]),
);

export default defineNuxtConfig({
  appConfig: { newsPhotos },
  // Habilita las herramientas de desarrollo
  devtools: { enabled: true },

  // Módulos instalados
  modules: ["@nuxt/content", "@nuxtjs/tailwindcss"],

  // Hoja principal (directivas de Tailwind + tokens y componentes propios)
  tailwindcss: {
    cssPath: "~/assets/css/main.css",
  },

  // IMPORTANTE: Habilitamos SSR para que las APIs de Upstash funcionen en Vercel
  ssr: true,

  // Configuración de Nuxt Content (Blog)
  content: {
    highlight: {
      theme: "one-dark-pro",
    },
    markdown: {
      anchorLinks: false,
    },
  },

  // Configuración del Head (SEO y Fuentes)
  app: {
    head: {
      htmlAttrs: { lang: "es" },
      title: "NEOTCG (NeoCaoh) — Simulador Pokémon TCG gratis en español",
      meta: [
        { charset: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1", key: "viewport" },
        { name: "theme-color", content: "#5541D4", key: "theme-color" },
        {
          name: "description",
          content:
            "NEOTCG (NeoCaoh) es el simulador Pokémon TCG gratis de la comunidad hispana. Juega online en español con Base Set, Jungle, Fossil, Team Rocket, Gym y la era Neo: arma tu mazo, compite en ranking y torneos.",
        },
        // Vista previa al compartir (WhatsApp, Facebook, X, Discord)
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: "NEOTCG" },
        { property: "og:locale", content: "es_CL" },
        { property: "og:locale:alternate", content: "en_US" },
        { name: "application-name", content: "NEOTCG" },
        { name: "apple-mobile-web-app-title", content: "NEOTCG", key: "apple-title" },
        { property: "og:title", content: "NEOTCG — Simulador Pokémon TCG gratis" },
        {
          property: "og:description",
          content:
            "El simulador Pokémon TCG de la comunidad hispana. Construye tu mazo y desafía al mundo, gratis.",
        },
        { property: "og:image", content: "https://www.neotcg.cl/og-image.jpg" },
        { property: "og:image:secure_url", content: "https://www.neotcg.cl/og-image.jpg" },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "630" },
        { property: "og:image:alt", content: "NeoCaoh — Un nuevo comienzo. El simulador de la comunidad hispana" },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:image", content: "https://www.neotcg.cl/og-image.jpg" },
      ],
      link: [
        { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
        { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png" },
        { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png", key: "apple-touch-icon" },
        { rel: "manifest", href: "/site.webmanifest", key: "manifest" },
        { rel: "alternate", type: "text/plain", href: "/llms.txt", title: "LLMs.txt" },
        { rel: "preconnect", href: "https://fonts.googleapis.com" },
        { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" },
        {
          rel: "stylesheet",
          href: "https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,500;0,600;0,700;0,800;0,900;1,700;1,800;1,900&family=DM+Sans:wght@300;400;500&family=DM+Mono:wght@400;500&display=swap",
        },
      ],
    },
  },

  // Variables de entorno
  runtimeConfig: {
    // Variables privadas (solo disponibles en el servidor/APIs)
    kvRestApiUrl: process.env.KV_REST_API_URL,
    kvRestApiToken: process.env.KV_REST_API_TOKEN,

    public: {
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || "http://localhost:3000",
      // Servidor del juego: las cuentas de la web y del juego son las mismas
      gameApi: process.env.NUXT_PUBLIC_GAME_API || "https://caoh-tcg.fly.dev",
    },
  },

  // Vite y correcciones de compatibilidad
  vite: {
    ssr: {
      noExternal: ["@clack/core", "@clack/prompts"],
    },
  },

  // Optimizamos Nitro para Vercel (quitamos el prerender forzado que congela la página)
  nitro: {
    // El sitemap ya no se prerenderiza: incluye los mazos públicos y debe salir al día
    prerender: {
      crawlLinks: false,
      routes: [],
      failOnError: false,
    },
  },

  // Caché de archivos estáticos (Vercel los servía con max-age=0: el navegador
  // revalidaba cada imagen en cada visita). Si cambias una imagen, cámbiale el nombre.
  routeRules: {
    // Panel mod: solo en el navegador (los datos llegan con el token, nunca en el HTML)
    "/mod": { ssr: false, headers: { "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" } },
    "/redaccion": { ssr: false, headers: { "x-robots-tag": "noindex, nofollow", "cache-control": "no-store" } },
    // Fichas de la guía que cambiaron de nombre al aclarar las reglas
    "/reglas/rhydon": { redirect: { to: "/reglas/brocks-rhydon", statusCode: 301 } },
    "/en/rules/rhydon": { redirect: { to: "/en/rules/brocks-rhydon", statusCode: 301 } },
    "/reglas/recycle": { redirect: { to: "/reglas/recycle-energy", statusCode: 301 } },
    "/en/rules/recycle": { redirect: { to: "/en/rules/recycle-energy", statusCode: 301 } },
    "/frames/**": { headers: { "cache-control": "public, max-age=2592000, stale-while-revalidate=604800" } },
    "/imagenes del juego/**": { headers: { "cache-control": "public, max-age=2592000, stale-while-revalidate=604800" } },
    "/icons/**": { headers: { "cache-control": "public, max-age=2592000, stale-while-revalidate=604800" } },
    // El catálogo cambia al correr `npm run subir-cartas`: poco tiempo + revalidar en segundo plano
    "/llms.txt": { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } },
    "/llms-full.txt": { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=86400" } },
    "/data/**": { headers: { "cache-control": "public, max-age=3600, stale-while-revalidate=86400" } },
    // Buscapelea (app móvil): el SW controla /buscapelea (sin "/" final) y se revisa siempre
    "/buscapelea/sw.js": { headers: { "service-worker-allowed": "/", "cache-control": "no-cache" } },
    "/buscapelea/manifest.webmanifest": { headers: { "content-type": "application/manifest+json", "cache-control": "public, max-age=3600" } },
    "/avatars/**": { headers: { "cache-control": "public, max-age=2592000, stale-while-revalidate=604800" } },
    "/buscapelea/stickers/**": { headers: { "cache-control": "public, max-age=86400, stale-while-revalidate=604800" } },
  },

  // Fecha de compatibilidad
  compatibilityDate: "2024-11-01",
});
