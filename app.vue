<script setup lang="ts">
import { SITE } from "~/data/site";

// URL canónica (siempre con www y sin "/" final) y og:url por página
const route = useRoute();
const canonical = computed(() => SITE.url + (route.path === "/" ? "/" : route.path.replace(/\/$/, "")));
// Inicio y descargas en español e inglés: hreflang para que Google muestre la
// versión correcta según el idioma de quien busca.
const LANG_PAIRS: Record<string, { es: string; en: string }> = {
  "/": { es: "/", en: "/en" },
  "/en": { es: "/", en: "/en" },
  "/descargar": { es: "/descargar", en: "/en/download" },
  "/en/download": { es: "/descargar", en: "/en/download" },
};
useHead(() => {
  const path = route.path === "/" ? "/" : route.path.replace(/\/$/, "");
  const pair = LANG_PAIRS[path];
  return {
    link: [
      { rel: "canonical", href: canonical.value },
      ...(pair
        ? [
            { rel: "alternate", hreflang: "es", href: SITE.url + pair.es },
            { rel: "alternate", hreflang: "en", href: SITE.url + pair.en },
            { rel: "alternate", hreflang: "x-default", href: SITE.url + pair.es },
          ]
        : []),
    ],
    meta: [{ property: "og:url", content: canonical.value }],
  };
});
</script>

<template>
  <div>
    <NuxtLoadingIndicator color="#5FE3D2" :height="3" :throttle="120" />
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </div>
</template>
