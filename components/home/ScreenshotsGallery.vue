<script setup lang="ts">
import { SCREENSHOTS, shotUrl } from "~/data/screenshots";

// Galería de capturas del juego (clic = ampliar). lang="en" para /en.
const props = withDefaults(defineProps<{ lang?: "es" | "en" }>(), { lang: "es" });
const en = computed(() => props.lang === "en");
const open = ref<number | null>(null);

function onKey(e: KeyboardEvent) {
  if (open.value === null) return;
  if (e.key === "Escape") open.value = null;
  if (e.key === "ArrowRight") open.value = (open.value + 1) % SCREENSHOTS.length;
  if (e.key === "ArrowLeft") open.value = (open.value + SCREENSHOTS.length - 1) % SCREENSHOTS.length;
}
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <section class="relative bg-night text-white px-6 md:px-[6vw] py-24 overflow-hidden">
    <div class="max-w-[1300px] mx-auto">
      <div class="sec-head mb-10">
        <span class="sec-head-sub text-aqua">
          <span class="stripes w-8 h-5 text-aqua" />
          {{ en ? "Screenshots" : "Así se ve" }}
        </span>
        <h2 class="sec-head-big text-white">{{ en ? "in game" : "el juego" }}</h2>
      </div>

      <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="(s, i) in SCREENSHOTS" :key="s.file" :class="i === 0 ? 'sm:col-span-2 lg:row-span-2' : ''">
          <button
            type="button"
            class="group block w-full text-left rounded-[20px] overflow-hidden bg-panel ring-1 ring-white/[0.06] hover:ring-aqua transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aqua"
            @click="open = i"
          >
            <img
              :src="shotUrl(s.file)"
              :alt="s.alt"
              width="1600"
              height="1000"
              loading="lazy"
              decoding="async"
              class="w-full aspect-[16/10] object-cover object-top transition-transform duration-500 group-hover:scale-[1.03]"
            />
            <span class="block px-4 py-3 font-display font-black italic uppercase text-lg">{{ en ? s.en : s.es }}</span>
          </button>
        </li>
      </ul>
    </div>

    <Teleport to="body">
      <div
        v-if="open !== null"
        class="fixed inset-0 z-[100] grid place-items-center bg-night/90 backdrop-blur-sm p-4"
        role="dialog"
        aria-modal="true"
        :aria-label="en ? SCREENSHOTS[open].en : SCREENSHOTS[open].es"
        @click="open = null"
      >
        <figure class="max-w-[1400px] w-full" @click.stop>
          <img :src="shotUrl(SCREENSHOTS[open].file)" :alt="SCREENSHOTS[open].alt" class="w-full rounded-[14px] shadow-2xl" />
          <figcaption class="mt-3 flex items-center gap-3">
            <span class="font-display font-black italic uppercase text-2xl">{{ en ? SCREENSHOTS[open].en : SCREENSHOTS[open].es }}</span>
            <span class="ml-auto flex gap-2">
              <button type="button" class="btn-outline !py-2" :aria-label="en ? 'Previous' : 'Anterior'" @click="open = (open! + SCREENSHOTS.length - 1) % SCREENSHOTS.length">
                <AppIcon name="arrow-left" class="w-4 h-4" />
              </button>
              <button type="button" class="btn-outline !py-2" :aria-label="en ? 'Next' : 'Siguiente'" @click="open = (open! + 1) % SCREENSHOTS.length">
                <AppIcon name="arrow-right" class="w-4 h-4" />
              </button>
              <button type="button" class="btn-outline !py-2" @click="open = null">{{ en ? "Close" : "Cerrar" }}</button>
            </span>
          </figcaption>
        </figure>
      </div>
    </Teleport>
  </section>
</template>
