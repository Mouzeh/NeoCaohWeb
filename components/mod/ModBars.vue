<script setup lang="ts">
import gsap from "gsap";
// Barras en SVG. Con `down` es divergente: `up` sobre la línea base y `down` bajo ella.
// Tooltip por barra (área de toque más grande que la barra) y crecimiento con GSAP.
type Item = { label: string; up: number; down?: number; tip?: string[] };
const props = withDefaults(defineProps<{
  items: Item[]; upColor?: string; downColor?: string; height?: number; fmt?: (v: number) => string; axisEvery?: number;
}>(), { upColor: "#7A68F2", downColor: "#FF4F6D", height: 220, axisEvery: 0 });

const wrap = ref<HTMLElement | null>(null);
const W = ref(1000);   // ancho real en px (las puntas redondeadas no se deforman)
let ro: ResizeObserver | null = null;
onMounted(() => {
  ro = new ResizeObserver(([e]) => { W.value = Math.max(200, Math.round(e.contentRect.width)); });
  if (wrap.value) ro.observe(wrap.value);
});
onBeforeUnmount(() => ro?.disconnect());
const PAD = { t: 14, b: 26, l: 4, r: 4 };
const diverging = computed(() => props.items.some((i) => (i.down ?? 0) !== 0));
const maxUp = computed(() => Math.max(1, ...props.items.map((i) => i.up)));
const maxDown = computed(() => Math.max(diverging.value ? 1 : 0, ...props.items.map((i) => Math.abs(i.down ?? 0))));
const plotH = computed(() => props.height - PAD.t - PAD.b);
const zeroY = computed(() => PAD.t + plotH.value * (maxUp.value / (maxUp.value + maxDown.value)));
const scale = computed(() => plotH.value / (maxUp.value + maxDown.value));
const slot = computed(() => (W.value - PAD.l - PAD.r) / Math.max(1, props.items.length));
const barW = computed(() => Math.max(2, Math.min(28, slot.value - 2)));   // ≥2px de separación
const x = (i: number) => PAD.l + i * slot.value + (slot.value - barW.value) / 2;
const fmt = (v: number) => (props.fmt ? props.fmt(v) : Math.round(v).toLocaleString("es-CL"));
const showLabel = (i: number) => {
  const n = props.items.length;
  const every = props.axisEvery || Math.ceil(n / 8);
  if (i === n - 1) return true;
  return i % every === 0 && n - 1 - i >= Math.max(2, every * 0.6);   // sin pisar la última
};

// Crecer desde la línea base
const svg = ref<SVGSVGElement | null>(null);
watch(() => props.items, async () => {
  await nextTick();
  if (!svg.value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.fromTo(svg.value.querySelectorAll(".b-up"), { scaleY: 0 }, { scaleY: 1, duration: 0.7, stagger: 0.012, ease: "power3.out", transformOrigin: "50% 100%" });
  gsap.fromTo(svg.value.querySelectorAll(".b-down"), { scaleY: 0 }, { scaleY: 1, duration: 0.7, stagger: 0.012, ease: "power3.out", transformOrigin: "50% 0%" });
}, { immediate: true, deep: true });

// Tooltip
const hover = ref<number | null>(null);
const tipStyle = computed(() => {
  if (hover.value == null) return {};
  const pct = ((x(hover.value) + barW.value / 2) / W.value) * 100;
  return { left: `${Math.min(82, Math.max(18, pct))}%` };
});
// Barra con punta redondeada (4px) anclada a la base
function barPath(x0: number, y0: number, w: number, h: number, upward: boolean) {
  if (h <= 0) return "";
  const r = Math.min(4, w / 2, h);
  if (upward) {
    const top = y0 - h;
    return `M${x0},${y0} V${top + r} Q${x0},${top} ${x0 + r},${top} H${x0 + w - r} Q${x0 + w},${top} ${x0 + w},${top + r} V${y0} Z`;
  }
  const bot = y0 + h;
  return `M${x0},${y0} V${bot - r} Q${x0},${bot} ${x0 + r},${bot} H${x0 + w - r} Q${x0 + w},${bot} ${x0 + w},${bot - r} V${y0} Z`;
}
</script>

<template>
  <div ref="wrap" class="relative" @mouseleave="hover = null">
    <svg ref="svg" :viewBox="`0 0 ${W} ${height}`" class="w-full block" :style="{ height: `${height}px` }" role="img" :aria-label="items.map((i) => `${i.label}: ${fmt(i.up)}${i.down ? `, ${fmt(i.down)}` : ''}`).join('; ')">
      <line :x1="0" :x2="W" :y1="zeroY" :y2="zeroY" stroke="rgba(255,255,255,0.18)" stroke-width="1" vector-effect="non-scaling-stroke" />
      <g v-for="(it, i) in items" :key="it.label + i">
        <rect :x="PAD.l + i * slot" :y="0" :width="slot" :height="height - PAD.b" fill="transparent" @mouseenter="hover = i" @focus="hover = i" @click="hover = i" />
        <path class="b-up pointer-events-none" :d="barPath(x(i), zeroY, barW, it.up * scale, true)" :fill="upColor" :opacity="hover == null || hover === i ? 1 : 0.45" />
        <path v-if="it.down" class="b-down pointer-events-none" :d="barPath(x(i), zeroY, barW, Math.abs(it.down) * scale, false)" :fill="downColor" :opacity="hover == null || hover === i ? 1 : 0.45" />
      </g>
    </svg>
    <div class="relative h-5 -mt-5 pointer-events-none">
      <span v-for="(it, i) in items" v-show="showLabel(i)" :key="'l' + i" class="absolute text-[0.68rem] text-white/40 -translate-x-1/2 whitespace-nowrap mp-num" :style="{ left: `${((x(i) + barW / 2) / W) * 100}%` }">{{ it.label }}</span>
    </div>
    <div v-if="hover != null && items[hover]" class="absolute top-0 -translate-x-1/2 pointer-events-none z-10 bg-[#211B52] border border-white/15 rounded-lg px-3 py-2 text-[0.8rem] shadow-xl min-w-[150px]" :style="tipStyle">
      <p class="font-display font-bold text-white">{{ items[hover].label }}</p>
      <template v-if="items[hover].tip?.length"><p v-for="(t, k) in items[hover].tip" :key="k" class="text-white/70 mp-num">{{ t }}</p></template>
      <template v-else>
        <p class="text-white/80 mp-num">{{ fmt(items[hover].up) }}</p>
        <p v-if="items[hover].down" class="text-white/80 mp-num">{{ fmt(items[hover].down!) }}</p>
      </template>
    </div>
  </div>
</template>
