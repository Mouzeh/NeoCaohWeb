<script setup lang="ts">
import gsap from "gsap";
// Barra flotante de cambios sin guardar. Guardar pide confirmación (afecta al juego en vivo).
const props = defineProps<{ count: number; busy?: boolean; canWrite: boolean; what: string }>();
const emit = defineEmits<{ discard: []; save: [] }>();
const confirming = ref(false);
const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function onEnter(el: Element, done: () => void) {
  if (reduce()) return done();
  gsap.fromTo(el, { y: 90, autoAlpha: 0, xPercent: -50, x: 0 }, { y: 0, autoAlpha: 1, duration: 0.6, ease: "back.out(1.6)", onComplete: done });
}
function onLeave(el: Element, done: () => void) {
  if (reduce()) return done();
  gsap.to(el, { y: 90, autoAlpha: 0, duration: 0.3, ease: "power2.in", onComplete: done });
}
watch(() => props.count, (n, o) => {
  if (n === 0) confirming.value = false;
  if (n > (o ?? 0) && !reduce()) gsap.fromTo(".mp-dock-count", { scale: 1.35 }, { scale: 1, duration: 0.4, ease: "back.out(3)" });
});
</script>

<template>
  <Teleport to="body">
    <Transition :css="false" @enter="onEnter" @leave="onLeave">
      <div v-if="count > 0" class="mp-dock" style="transform: translateX(-50%)" role="region" aria-label="Cambios sin guardar">
        <p class="text-sm text-white/80">
          <span class="mp-dock-count inline-block mp-num text-aqua font-bold">{{ count }}</span>
          {{ count === 1 ? "cambio sin guardar" : "cambios sin guardar" }}
          <span v-if="!canWrite" class="block text-white/45 text-[0.8rem]">Solo un Admin puede guardarlos.</span>
          <span v-else-if="confirming" class="block text-[#FFD43B] text-[0.82rem]">Se aplica al juego en vivo: {{ what }}.</span>
        </p>
        <div class="flex gap-2">
          <button type="button" class="mp-btn" :disabled="busy" @click="confirming ? (confirming = false) : emit('discard')">
            {{ confirming ? "Cancelar" : "Descartar" }}
          </button>
          <button
            v-if="canWrite"
            type="button"
            class="mp-btn mp-btn-primary"
            :disabled="busy"
            @click="confirming ? (emit('save'), (confirming = false)) : (confirming = true)"
          >
            {{ busy ? "Guardando…" : confirming ? "Sí, publicar" : "Guardar" }}
          </button>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
