<script setup lang="ts">
import gsap from "gsap";
import { cardImg, onCardImgError, type PackCard, type PackOdds } from "~/composables/useModPanel";

const props = defineProps<{ canWrite: boolean }>();
const { call } = useModPanel();
const toast = ref<{ show: (m: string, e?: boolean) => void } | null>(null);

// Lo publicado, lo de fábrica y el borrador
const live = ref<PackOdds | null>(null);
const defaults = ref<{ holo: number; weights: Record<string, number> } | null>(null);
const holo = ref(0.12);
const weights = ref<Record<string, number>>({});
const loadError = ref("");
const saving = ref(false);

const liveWeights = computed(() => Object.fromEntries((live.value?.cards ?? []).map((c) => [`${c.id}|${c.rarity}`, c.weight])));

async function load() {
  loadError.value = "";
  try {
    const r = await call<{ current: PackOdds; defaults: { holo: number; weights: Record<string, number> } }>("/packs/jungle");
    live.value = r.current; defaults.value = r.defaults;
    reset();
  } catch (e: any) { loadError.value = e.message; }
}
function reset() {
  if (!live.value) return;
  holo.value = live.value.holo;
  weights.value = Object.fromEntries(live.value.cards.map((c) => [`${c.id}|${c.rarity}`, c.weight]));
}
onMounted(load);

// ── Probabilidades en vivo (mismo cálculo que el servidor) ──
const SLOTS: Record<string, number> = { COMMON: 6, UNCOMMON: 2 };
const RARITIES = [
  { key: "RARE_HOLO", label: "Rara holo", note: "La rara del sobre, cuando sale holo" },
  { key: "RARE", label: "Rara", note: "La rara del sobre, cuando no es holo" },
  { key: "UNCOMMON", label: "Infrecuente", note: "2 por sobre" },
  { key: "COMMON", label: "Común", note: "6 por sobre" },
];
const odds = computed(() => {
  const cards = live.value?.cards ?? [];
  const slots = { ...SLOTS, RARE: 1 - holo.value, RARE_HOLO: holo.value };
  const totals: Record<string, number> = {};
  for (const c of cards) totals[c.rarity] = (totals[c.rarity] ?? 0) + (weights.value[`${c.id}|${c.rarity}`] ?? 1);
  return cards.map((c) => {
    const w = weights.value[`${c.id}|${c.rarity}`] ?? 1;
    const per = totals[c.rarity] > 0 ? (slots[c.rarity as keyof typeof slots] ?? 0) * w / totals[c.rarity] : 0;
    return { ...c, weight: w, per_pack: per, one_in: per > 0 ? 1 / per : null };
  });
});
const byRarity = computed(() => RARITIES.map((r) => ({ ...r, cards: odds.value.filter((c) => c.rarity === r.key) })).filter((g) => g.cards.length));

// Cambios contra lo publicado
const changes = computed(() => {
  let n = live.value && Math.abs(holo.value - live.value.holo) > 1e-9 ? 1 : 0;
  for (const [k, w] of Object.entries(weights.value)) if (Math.abs(w - (liveWeights.value[k] ?? 1)) > 1e-9) n++;
  return n;
});

// ── Controles: el peso se mueve en escala logarítmica (0,001 a 5) ──
const LOG_MIN = -3, LOG_MAX = Math.log10(5);
const toPos = (w: number) => (w <= 0 ? 0 : Math.max(0, Math.min(1000, Math.round(((Math.log10(w) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * 1000))));
const fromPos = (p: number) => (p <= 0 ? 0 : Math.round(10 ** (LOG_MIN + (p / 1000) * (LOG_MAX - LOG_MIN)) * 10000) / 10000);
function setWeight(c: PackCard, w: number) { weights.value = { ...weights.value, [`${c.id}|${c.rarity}`]: w }; }

const oneIn = (v: number | null) => (v == null ? "No sale" : v < 1.05 ? `${(1 / v).toFixed(1)} por sobre` : `1 de cada ${v < 10 ? v.toFixed(1) : Math.round(v).toLocaleString("es-CL")}`);
const pct = (x: number) => `${(x * 100).toLocaleString("es-CL", { maximumFractionDigits: 2 })} %`;
// Ancho de la barra: escala log de 1/2000 a 1 copia por sobre
const barW = (per: number) => (per <= 0 ? 0 : Math.max(2, Math.min(100, ((Math.log10(per) + 3.3) / 3.3) * 100)));

// Barras que se transforman al cambiar valores
const root = ref<HTMLElement | null>(null);
watch(odds, async () => {
  await nextTick();
  if (!root.value) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.value.querySelectorAll<HTMLElement>("[data-bar]").forEach((el) => {
    gsap.to(el, { width: `${el.dataset.bar}%`, duration: reduce ? 0 : 0.5, ease: "power3.out", overwrite: true });
  });
}, { deep: true, immediate: false });
watch(live, async () => {
  await nextTick();
  if (!root.value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  gsap.from(root.value.querySelectorAll(".pk-row"), { y: 16, autoAlpha: 0, duration: 0.45, stagger: 0.012, ease: "power3.out" });
});

function applyDefaults() {
  if (!defaults.value || !live.value) return;
  holo.value = defaults.value.holo;
  const w: Record<string, number> = {};
  for (const c of live.value.cards) w[`${c.id}|${c.rarity}`] = defaults.value.weights[c.id] ?? 1;
  weights.value = w;
}
function allNormal() {
  if (!live.value) return;
  holo.value = live.value.base_holo ?? 0.12;
  weights.value = Object.fromEntries(live.value.cards.map((c) => [`${c.id}|${c.rarity}`, 1]));
}

async function save() {
  if (!live.value) return;
  saving.value = true;
  // El servidor guarda un peso por carta (las holo y las no holo tienen ids distintos)
  const w: Record<string, number> = {};
  for (const c of live.value.cards) w[c.id] = weights.value[`${c.id}|${c.rarity}`] ?? 1;
  try {
    const r = await call<{ current: PackOdds }>("/packs/jungle", { method: "PUT", body: { tuning: { holo: holo.value, weights: w } } });
    live.value = r.current; reset();
    toast.value?.show("Ratios de Jungla publicados. Ya rigen en los sobres nuevos.");
  } catch (e: any) { toast.value?.show(e.message, true); }
  saving.value = false;
}

const holoFill = computed(() => `${(holo.value / 0.6) * 100}%`);
</script>

<template>
  <section ref="root">
    <header class="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-8">
      <div>
        <h2 class="mp-h2">Sobres de Jungla</h2>
        <p class="mp-lede mt-3">
          Cada sobre trae 6 comunes, 2 infrecuentes y 1 rara, que puede salir holo. El peso decide cuánto sale una carta frente a las de su misma rareza: 1 es normal y 0 la saca del sobre. Rige para los tres diseños del sobre.
        </p>
      </div>
      <div class="flex flex-wrap gap-2 shrink-0">
        <button type="button" class="mp-btn" :disabled="!defaults" @click="applyDefaults">Valores de fábrica</button>
        <button type="button" class="mp-btn" :disabled="!live" @click="allNormal">Todo en peso 1</button>
      </div>
    </header>

    <p v-if="loadError" class="mp-card p-6 text-[#FF8BA0]">{{ loadError }} <button class="mp-btn ml-3" @click="load">Reintentar</button></p>
    <div v-else-if="!live" class="grid gap-3"><div v-for="n in 6" :key="n" class="mp-skel h-16" /></div>

    <template v-else>
      <!-- Holo -->
      <div class="mp-card p-5 md:p-6 mb-6 grid md:grid-cols-[1fr_auto] gap-6 items-center">
        <div>
          <label for="pk-holo" class="font-display font-bold text-lg">Probabilidad de que la rara salga holo</label>
          <input
            id="pk-holo" v-model.number="holo" type="range" min="0" max="0.6" step="0.005"
            class="mp-range mt-3" :style="{ '--fill': holoFill, '--tint': '#FFD43B' }"
          />
          <p class="text-sm text-white/45 mt-1">El sobre original de 1999 era 1 de cada 3. Aquí partió en 12 %.</p>
        </div>
        <div class="text-right">
          <p class="mp-num text-[2.6rem] leading-none text-[#FFD43B]">{{ pct(holo) }}</p>
          <p class="text-sm text-white/55 mt-1">{{ holo > 0 ? `1 holo cada ${(1 / holo).toFixed(1)} sobres` : "Sin holos" }}</p>
        </div>
      </div>

      <!-- Por rareza -->
      <div v-for="g in byRarity" :key="g.key" class="mb-8">
        <div class="flex items-baseline justify-between gap-4 mb-3 px-1">
          <h3 class="font-display font-black italic uppercase text-2xl">{{ g.label }}</h3>
          <span class="text-sm text-white/45">{{ g.note }}</span>
        </div>
        <ul class="mp-card divide-y divide-white/[0.06]">
          <li
            v-for="c in g.cards"
            :key="c.id + c.rarity"
            class="pk-row grid grid-cols-[44px_1fr] sm:grid-cols-[44px_minmax(140px,1fr)_minmax(180px,1.4fr)_150px] gap-x-4 gap-y-2 items-center px-4 py-3"
            :class="Math.abs(c.weight - (liveWeights[c.id + '|' + c.rarity] ?? 1)) > 1e-9 ? 'bg-aqua/[0.04]' : ''"
          >
            <img :src="cardImg(c.img)" alt="" class="w-11 rounded-[4px] row-span-2 sm:row-span-1" loading="lazy" @error="onCardImgError($event, c.img)" />
            <div class="min-w-0">
              <p class="font-display font-bold text-[1.05rem] leading-tight truncate">{{ c.name }}</p>
              <p class="mp-num text-[0.72rem] text-white/40">#{{ c.number }} · peso {{ c.weight.toLocaleString("es-CL", { maximumFractionDigits: 4 }) }}</p>
            </div>
            <div class="col-start-2 sm:col-start-auto">
              <input
                type="range" min="0" max="1000" step="1" :value="toPos(c.weight)"
                class="mp-range"
                :style="{ '--fill': `${toPos(c.weight) / 10}%`, '--tint': c.weight < 1 ? '#FF4F6D' : '#5FE3D2' }"
                :aria-label="`Peso de ${c.name}`"
                @input="setWeight(c, fromPos(+($event.target as HTMLInputElement).value))"
              />
              <div class="flex gap-1.5 mt-1">
                <button type="button" class="mp-chip !h-7 !text-[0.8rem]" @click="setWeight(c, 1)">Normal</button>
                <button type="button" class="mp-chip !h-7 !text-[0.8rem]" @click="setWeight(c, 0)">No sale</button>
              </div>
            </div>
            <div class="col-start-2 sm:col-start-auto sm:text-right">
              <p class="mp-num text-[0.95rem]" :class="c.one_in && c.one_in > 100 ? 'text-[#FFD43B]' : 'text-white'">{{ oneIn(c.one_in) }}</p>
              <div class="h-1.5 rounded-full bg-white/[0.07] mt-1.5 overflow-hidden">
                <div class="h-full rounded-full bg-aqua" :data-bar="barW(c.per_pack)" :style="{ width: `${barW(c.per_pack)}%` }" />
              </div>
            </div>
          </li>
        </ul>
      </div>
    </template>

    <ModDock :count="changes" :busy="saving" :can-write="canWrite" what="los sobres de Jungla que se abran desde ahora" @discard="reset" @save="save" />
    <ModToast ref="toast" />
  </section>
</template>
