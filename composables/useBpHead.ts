// <head> de Buscapelea: manifest propio, ícono y modo app en iPhone
export function useBpHead(title: string) {
  useHead({
    title,
    htmlAttrs: { class: "bp-html" },
    meta: [
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content", key: "viewport" },
      { name: "theme-color", content: "#140F33", key: "theme-color" },
      { name: "apple-mobile-web-app-title", content: "Buscapelea", key: "apple-title" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" },
      { name: "description", content: "Buscapelea: organiza peleas de NEOTCG desde el celular. Busca rival, chat global y notificaciones al instante." },
      { property: "og:title", content: "Buscapelea — NEOTCG" },
      { property: "og:image", content: "https://www.neotcg.cl/buscapelea/icons/full-512.png" },
    ],
    link: [
      { rel: "manifest", href: "/buscapelea/manifest.webmanifest", key: "manifest" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/buscapelea/icons/full-180.png", key: "apple-touch-icon" },
      { rel: "icon", type: "image/png", href: "/buscapelea/icons/logo-96.png" },
    ],
  });
}
