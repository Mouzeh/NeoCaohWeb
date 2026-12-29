<script setup lang="ts">
// Buscapelea (app compañera para organizar peleas): noticia destacada del Home y tarjeta en Descargas
const props = withDefaults(defineProps<{ badge?: string; lang?: "es" | "en" }>(), { badge: "Destacado · Nuevo", lang: "es" });
const t = (es: string, en: string) => (props.lang === "en" ? en : es);
const APK_URL = "https://www.mediafire.com/file/hgaezpbf5c7xvy7/Buscapelea.apk/file";
const STEPS = [
  { n: "1", t: t("Publica «Busco pelea»", "Post “Looking for a match”"), d: t("Formato, ahora o a una hora, y una nota.", "Format, now or at a set time, and a note.") },
  { n: "2", t: t("Te avisan al celular", "Get notified on your phone"), d: t("Notificación cuando alguien acepta.", "A notification when someone accepts.") },
  { n: "3", t: t("Peleen en NEOTCG", "Battle on NEOTCG"), d: t("Al abrir el juego lo desafías con un toque.", "Open the game and challenge them with one tap.") },
];
</script>

<template>
  <article class="bpf relative mb-6 overflow-hidden rounded-[26px] bg-panel">
    <div class="grid lg:grid-cols-[0.9fr_1.1fr]">
      <!-- Portada -->
      <div class="bpf-cover relative flex min-h-[260px] items-center justify-center overflow-hidden p-10">
        <span class="bpf-rays" aria-hidden="true" />
        <img src="/buscapelea/icons/emblem-256.png" :alt="t('Emblema de Buscapelea', 'Buscapelea emblem')" width="256" height="256"
             class="bpf-emblem relative w-[180px] md:w-[230px]" loading="lazy" />
        <span class="absolute left-4 top-4 rounded-full bg-night px-3 py-1 font-display text-[0.7rem] font-bold uppercase tracking-[0.18em] text-white">
          {{ badge }}
        </span>
      </div>

      <!-- Texto -->
      <div class="flex flex-col justify-center p-6 md:p-10 lg:p-12">
        <p class="font-mono text-[0.68rem] uppercase tracking-[0.2em] text-aqua">{{ t('App compañera · Android y PWA', 'Companion app · Android and PWA') }}</p>
        <h3 class="mt-3 font-display text-[2.4rem] font-black uppercase italic leading-[0.95] text-white md:text-[3.2rem]">
          Buscapelea
        </h3>
        <p class="mt-4 max-w-xl text-[1.02rem] leading-relaxed text-white/75">
          {{
            t(
              'Organiza tus peleas desde el celular sin abrir el juego: publica que buscas rival, recibe una notificación cuando alguien acepte y chatea con la comunidad. Usa tu misma cuenta de NEOTCG.',
              'Set up your matches from your phone without opening the game: post that you are looking for an opponent, get a notification when someone accepts, and chat with the community. Use your same NEOTCG account.',
            )
          }}
        </p>

        <ol class="mt-6 grid gap-3 sm:grid-cols-3">
          <li v-for="s in STEPS" :key="s.n" class="rounded-2xl bg-night/60 p-4">
            <span class="font-display text-2xl font-black italic text-aqua">{{ s.n }}</span>
            <p class="mt-1 font-display text-[1.05rem] font-bold uppercase leading-tight text-white">{{ s.t }}</p>
            <p class="mt-1 text-[0.85rem] leading-snug text-white/60">{{ s.d }}</p>
          </li>
        </ol>

        <div class="mt-7 flex flex-wrap gap-3">
          <a :href="APK_URL" target="_blank" rel="noopener noreferrer" class="btn-primary">
            <AppIcon name="android" class="h-5 w-5" /> {{ t('Descargar APK', 'Download APK') }}
          </a>
          <NuxtLink to="/buscapelea" class="btn-outline">
            <AppIcon name="globe" class="h-5 w-5" /> {{ t('Abrir en el navegador', 'Open in browser') }}
          </NuxtLink>
          <NuxtLink to="/blog/buscapelea-llega" class="btn-base px-4 text-white/70 hover:text-white">
            {{ t('Cómo funciona', 'How it works') }} <AppIcon name="arrow-right" class="h-4 w-4" />
          </NuxtLink>
        </div>
        <p class="mt-4 text-[0.82rem] text-white/50">
          iPhone: {{ t("abre", "open") }} <NuxtLink to="/buscapelea" class="underline">neotcg.cl/buscapelea</NuxtLink>
          {{
            t(
              'en Safari → Compartir → «Agregar a inicio» para instalarla y recibir notificaciones.',
              'in Safari → Share → “Add to Home Screen” to install it and get notifications.',
            )
          }}
        </p>
      </div>
    </div>
  </article>
</template>

<style scoped>
.bpf-cover {
  background: radial-gradient(circle at 50% 50%, #8b3dff 0%, #5b1fe0 45%, #2c1180 100%);
}
.bpf-rays {
  position: absolute;
  inset: -50%;
  background: repeating-conic-gradient(from 0deg, rgba(255, 255, 255, 0.09) 0deg 10deg, transparent 10deg 22deg);
  animation: bpf-spin 60s linear infinite;
}
.bpf-emblem {
  filter: drop-shadow(0 22px 30px rgba(10, 0, 40, 0.55));
  transition: transform 0.6s cubic-bezier(0.22, 1, 0.36, 1);
}
.bpf:hover .bpf-emblem {
  transform: rotate(-6deg) scale(1.05);
}
@keyframes bpf-spin {
  to {
    transform: rotate(360deg);
  }
}
@media (prefers-reduced-motion: reduce) {
  .bpf-rays {
    animation: none;
  }
}
</style>
