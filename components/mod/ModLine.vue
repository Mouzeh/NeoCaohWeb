<script setup lang="ts">
import gsap from "gsap";
// Línea de una serie (2px) con área suave, cruz y tooltip; se dibuja con GSAP.
const props = withDefaults(defineProps<{ points: { label: string; value: number }[]; color?: string; height?: number; fmt?: (v: number) => string }>(),
  { color: "#7A68F2", height: 200 });
const wrap = ref<HTMLElement | null>(null);
const W = ref(800);
let ro: ResizeObserver | null = null;
onMounted(() => { ro = new ResizeObserver(([e]) => (W.value = Math.max(200, Math.round(e.contentRect.width)))); if (wrap.value) ro.observe(wrap.value); });
onBeforeUnmount(() => ro?.disconnect());

const PAD = { t: 16, b: 24, l: 6, r: 6 };
const fmt = (v: number) => (props.fmt ? props.fmt(v) : Math.round(v).toLocaleString("es-CL"));
const min = computed(() => Math.min(...props.points.map((p) => p.value)));
const max = computed(() => Math.max(...props.points.map((p) => p.value)));
const span = computed(() => Math.max(1, max.value - min.value) * 1.15);
const lo = computed(() => min.value - (span.value - (max.value - min.value)) / 2);
const px = (i: number) => PAD.l + (i / Math.max(1, props.points.length - 1)) * (W.value - PAD.l - PAD.r);
const py = (v: number) => PAD.t + (1 - (v - lo.value) / span.value) * (props.height - PAD.t - PAD.b);
const line = computed(() => props.points.map((p, i) => `${i ? "L" : "M"}${px(i)},${py(p.value)}`).join(" "));
const area = computed(() => `${line.value} L${px(props.points.length - 1)},${props.height - PAD.b} L${px(0)},${props.height - PAD.b} Z`);

const path = ref<SVGPathElement | null>(null);
watch(() => props.points, async () => {
  await nextTick();
  if (!path.value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const len = path.value.getTotalLength();
  gsap.fromTo(path.value, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.2, ease: "power2.inOut", clearProps: "strokeDasharray,strokeDashoffset" });
}, { immediate: true, deep: true });

const hover = ref<number | null>(null);
function onMove(e: MouseEvent) {
  const r = (e.currentTarget as SVGElement).getBoundingClientRect();
  const t = (e.clientX - r.left - PAD.l) / (r.width - PAD.l - PAD.r);
  hover.value = Math.max(0, Math.min(props.points.length - 1, Math.round(t * (props.points.length - 1))));
}
</script>

<template>
  <div ref="wrap" class="relative">
    <svg :viewBox="`0 0 ${W} ${height}`" class="w-full block" :style="{ height: `${height}px` }" role="img" :aria-label="points.map((p) => `${p.label}: ${fmt(p.value)}`).join('; ')" @mousemove="onMove" @mouseleave="hover = null">
      <path :d="area" :fill="color" opacity="0.1" />
      <path ref="path" :d="line" fill="none" :stroke="color" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <template v-if="hover != null">
        <line :x1="px(hover)" :x2="px(hover)" :y1="PAD.t" :y2="height - PAD.b" stroke="rgba(255,255,255,0.25)" />
        <circle :cx="px(hover)" :cy="py(points[hover].value)" r="5" :fill="color" stroke="#17133A" stroke-width="2" />
      </template>
      <text v-if="points.length" :x="px(0)" :y="height - 6" fill="rgba(255,255,255,0.4)" font-size="11">{{ points[0].label }}</text>
      <text v-if="points.length > 1" :x="px(points.length - 1)" :y="height - 6" text-anchor="end" fill="rgba(255,255,255,0.4)" font-size="11">{{ points[points.length - 1].label }}</text>
    </svg>
    <div v-if="hover != null" class="absolute top-0 -translate-x-1/2 pointer-events-none bg-[#211B52] border border-white/15 rounded-lg px-3 py-2 text-[0.8rem]" :style="{ left: `${Math.min(85, Math.max(15, (px(hover) / W) * 100))}%` }">
      <p class="font-display font-bold">{{ points[hover].label }}</p>
      <p class="mp-num text-white/80">{{ fmt(points[hover].value) }}</p>
    </div>
  </div>
</template>
