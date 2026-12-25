<script setup lang="ts">
import gsap from "gsap";
import { SCREENSHOTS, shotUrl } from "~/data/screenshots";

// Galería de capturas del juego (clic = ampliar). lang="en" para /en.
const props = withDefaults(defineProps<{ lang?: "es" | "en" }>(), { lang: "es" });
const en = computed(() => props.lang === "en");
const open = ref<number | null>(null);
const root = ref<HTMLElement | null>(null);
const closeBtn = ref<HTMLButtonElement | null>(null);
const bigImg = ref<HTMLImageElement | null>(null);
let opener: HTMLElement | null = null;
let touchX = 0;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function show(i: number, e: Event) {
  opener = e.currentTarget as HTMLElement;
  open.value = i;
}
const close = () => (open.value = null);
function go(dir: 1 | -1) {
  if (open.value === null) return;
  open.value = (open.value + dir + SCREENSHOTS.length) % SCREENSHOTS.length;
  if (!reduced() && bigImg.value)
    gsap.fromTo(bigImg.value, { x: dir * 48, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.35, ease: "power3.out", overwrite: true });
}

function onKey(e: KeyboardEvent) {
  if (open.value === null) return;
  if (e.key === "Escape") close();
  if (e.key === "ArrowRight") go(1);
  if (e.key === "ArrowLeft") go(-1);
}
function onTouchEnd(e: TouchEvent) {
  const dx = e.changedTouches[0].clientX - touchX;
  if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
}

// Apertura y cierre del visor
function onEnter(el: Element, done: () => void) {
  document.documentElement.style.overflow = "hidden";
  closeBtn.value?.focus({ preventScroll: true });
  if (reduced()) return done();
  gsap
    .timeline({ onComplete: done })
    .fromTo(el, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: "none" })
    .fromTo(el.querySelector("figure"), { scale: 0.92, y: 24 }, { scale: 1, y: 0, duration: 0.45, ease: "back.out(1.5)" }, 0);
}
function onLeave(el: Element, done: () => void) {
  document.documentElement.style.overflow = "";
  opener?.focus({ preventScroll: true });
  if (reduced()) return done();
  gsap.to(el, { autoAlpha: 0, duration: 0.18, ease: "power2.in", onComplete: done });
}
onBeforeUnmount(() => {
  if (open.value !== null) document.documentElement.style.overflow = "";
});

useGsap((mm) => {
  mm.add(MOTION_OK, () => {
    revealOnScroll(".sec-head", { y: 30 });
    revealOnScroll(".shot");
  });
}, root);
onMounted(() => window.addEventListener("keydown", onKey));
onBeforeUnmount(() => window.removeEventListener("keydown", onKey));
</script>

<template>
  <section ref="root" class="relative bg-night text-white px-6 md:px-[6vw] py-24 overflow-hidden">
    <div class="max-w-[1300px] mx-auto">
      <div class="sec-head mb-10">
        <span class="sec-head-sub text-aqua">
          <span class="stripes w-8 h-5 text-aqua" />
          {{ en ? "Screenshots" : "Así se ve" }}
        </span>
        <h2 class="sec-head-big text-white">{{ en ? "in game" : "el juego" }}</h2>
      </div>

      <ul class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <li v-for="(s, i) in SCREENSHOTS" :key="s.file" class="shot" :class="i === 0 ? 'sm:col-span-2 lg:row-span-2' : ''">
          <button
            type="button"
            class="group block w-full text-left rounded-[20px] overflow-hidden bg-panel ring-1 ring-white/[0.06] hover:ring-aqua transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aqua"
            @click="show(i, $event)"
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
      <Transition :css="false" @enter="onEnter" @leave="onLeave">
      <div
        v-if="open !== null"
        class="fixed inset-0 z-[850] grid text-white place-items-center bg-night/90 backdrop-blur-sm p-4"
        role="dialog"
        aria-modal="true"
        :aria-label="en ? SCREENSHOTS[open].en : SCREENSHOTS[open].es"
        @click="close"
        @touchstart.passive="touchX = $event.touches[0].clientX"
        @touchend.passive="onTouchEnd"
      >
        <figure class="w-full max-w-[min(1400px,calc((100svh-7rem)*1.6))]" @click.stop>
          <img ref="bigImg" :src="shotUrl(SCREENSHOTS[open].file)" :alt="SCREENSHOTS[open].alt" class="w-full rounded-[14px] shadow-2xl" />
          <figcaption class="mt-3 flex flex-wrap items-center gap-3">
            <span class="font-display font-black italic uppercase text-2xl">{{ en ? SCREENSHOTS[open].en : SCREENSHOTS[open].es }}</span>
            <span class="ml-auto flex gap-2">
              <button type="button" class="btn-outline !py-2" :aria-label="en ? 'Previous' : 'Anterior'" @click="go(-1)">
                <AppIcon name="arrow-left" class="w-4 h-4" />
              </button>
              <button type="button" class="btn-outline !py-2" :aria-label="en ? 'Next' : 'Siguiente'" @click="go(1)">
                <AppIcon name="arrow-right" class="w-4 h-4" />
              </button>
              <button ref="closeBtn" type="button" class="btn-outline !py-2" @click="close">{{ en ? "Close" : "Cerrar" }}</button>
            </span>
          </figcaption>
        </figure>
      </div>
      </Transition>
    </Teleport>
  </section>
</template>
