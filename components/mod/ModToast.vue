<script setup lang="ts">
import gsap from "gsap";
// Aviso breve (guardado, error). Uso: const toast = ref(); toast.value.show("…", true)
const msg = ref(""); const err = ref(false); const on = ref(false);
let t: ReturnType<typeof setTimeout> | undefined;
function show(m: string, isError = false) {
  msg.value = m; err.value = isError; on.value = true;
  clearTimeout(t); t = setTimeout(() => (on.value = false), isError ? 6000 : 3200);
}
defineExpose({ show });
const enter = (el: Element, done: () => void) => gsap.fromTo(el, { x: 40, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.45, ease: "power3.out", onComplete: done });
const leave = (el: Element, done: () => void) => gsap.to(el, { x: 40, autoAlpha: 0, duration: 0.3, onComplete: done });
</script>
<template>
  <Teleport to="body">
    <Transition :css="false" @enter="enter" @leave="leave">
      <div v-if="on" class="mp-toast" :class="err ? 'is-error' : ''" role="status" aria-live="polite">
        <p class="text-sm" :class="err ? 'text-[#FF8BA0]' : 'text-white'">{{ msg }}</p>
      </div>
    </Transition>
  </Teleport>
</template>
