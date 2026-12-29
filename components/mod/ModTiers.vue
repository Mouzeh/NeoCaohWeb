<script setup lang="ts">
import gsap from "gsap";
import { cardImg, onCardImgError, MP_TIER_COLOR, MP_TIER_ORDER, type TierCard } from "~/composables/useModPanel";

const props = defineProps<{ canWrite: boolean }>();
const emit = defineEmits<{ simulate: [] }>();
const { call, powerDraft } = useModPanel();
const toast = ref<{ show: (m: string, e?: boolean) => void } | null>(null);

const SETS = [{ key: "base", label: "Base Set" }, { key: "jungle", label: "Jungla" }];
const setKey = ref("base");
const cards = ref<TierCard[]>([]);
const thresholds = ref<[string, number][]>([]);
const loading = ref(true);
const loadError = ref("");
const saving = ref(false);

async function load() {
  loading.value = true; loadError.value = "";
  try {
    const r = await call<{ cards: TierCard[]; thresholds: [string, number][] }>(`/tiers/${setKey.value}`);
    cards.value = r.cards; thresholds.value = r.thresholds;
  } catch (e: any) { loadError.value = e.message; }
  loading.value = false;
  await nextTick();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches)
    gsap.from(".tr-row", { y: 14, autoAlpha: 0, duration: 0.4, stagger: 0.008, ease: "power3.out" });
}
onMounted(load);
watch(setKey, load);

// Poder que se ve: el del borrador si lo hay
const powerOf = (c: TierCard) => powerDraft.value[c.id] ?? c.power;
function setPower(c: TierCard, v: number) {
  const n = Math.max(0, Math.min(100, Math.round(v)));
  const next = { ...powerDraft.value };
  if (n === c.power) delete next[c.id]; else next[c.id] = n;
  powerDraft.value = next;
}
const setIds = computed(() => new Set(cards.value.map((c) => c.id)));
const changes = computed(() => Object.keys(powerDraft.value).filter((id) => setIds.value.has(id)).length);
const totalDraft = computed(() => Object.keys(powerDraft.value).length);

// Banda de un poder (misma escala que el promedio del mazo)
const band = (p: number) => thresholds.value.find(([, min]) => p >= min)?.[0] ?? "C";

// Filtros
const q = ref("");
const onlyZero = ref(false);
const sort = ref<"number" | "power">("number");
const shown = computed(() => {
  const s = q.value.trim().toLowerCase();
  let list = cards.value.filter((c) => (!s || c.name.toLowerCase().includes(s)) && (!onlyZero.value || powerOf(c) === 0));
  if (sort.value === "power") list = [...list].sort((a, b) => powerOf(b) - powerOf(a));
  return list;
});

// Sugerido para Jungla (lista del 18-12-2026): Tier 1 · Tier 2 · Tier 3, y el resto sin poder parte en 18
const SUGGEST: Record<string, number> = {
  Lickitung: 62, Wigglytuff: 62, Clefable: 62, Electrode: 60, Snorlax: 62,
  Scyther: 50, Pinsir: 46, "Mr. Mime": 50, Pidgeot: 46, Venomoth: 44, Vileplume: 46,
  Dodrio: 34, Kangaskhan: 34, "Poké Ball": 32,
};
function applySuggested() {
  const next = { ...powerDraft.value };
  for (const c of cards.value) {
    const want = SUGGEST[c.name] ?? (c.power === 0 && c.type === "POKEMON" ? 18 : null);
    if (want == null) continue;
    if (want === c.power) delete next[c.id]; else next[c.id] = want;
  }
  powerDraft.value = next;
}
function discard() {
  const next = { ...powerDraft.value };
  for (const id of setIds.value) delete next[id];
  powerDraft.value = next;
}

// ── Impacto en los mazos guardados (con espera para no saturar) ──
type Impact = { total: number; now: Record<string, number>; draft: Record<string, number>; moved: { id: string; name: string; src: string; from: string; to: string }[] };
const impact = ref<Impact | null>(null);
const impactBusy = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;
watch(powerDraft, () => { clearTimeout(timer); timer = setTimeout(runImpact, 650); }, { deep: true });
async function runImpact() {
  impactBusy.value = true;
  try { impact.value = await call<Impact>("/simulate/impact", { method: "POST", body: { draft: powerDraft.value } }); }
  catch (e: any) { toast.value?.show(e.message, true); }
  impactBusy.value = false;
}
onMounted(runImpact);
const maxCount = computed(() => Math.max(1, ...MP_TIER_ORDER.flatMap((t) => [impact.value?.now[t] ?? 0, impact.value?.draft[t] ?? 0])));
watch(impact, async () => {
  await nextTick();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll<HTMLElement>("[data-h]").forEach((el) =>
    gsap.to(el, { height: `${el.dataset.h}%`, duration: reduce ? 0 : 0.7, ease: "expo.out", overwrite: true }));
});

async function save() {
  saving.value = true;
  // Solo lo que cambió esta persona: lo que otro mod guardó mientras tanto se conserva
  const changes: Record<string, number> = {};
  for (const c of cards.value) if (powerDraft.value[c.id] != null) changes[c.id] = powerDraft.value[c.id];
  try {
    const r = await call<{ cards: TierCard[] }>(`/tiers/${setKey.value}`, { method: "PUT", body: { changes } });
    cards.value = r.cards;
    // Lo que se haya movido mientras guardaba sigue en el borrador
    const next = { ...powerDraft.value };
    for (const id in changes) if (next[id] === changes[id]) delete next[id];
    powerDraft.value = next;
    toast.value?.show("Poderes publicados. Los tiers de los mazos ya se calculan con ellos.");
  } catch (e: any) { toast.value?.show(e.message, true); }
  saving.value = false;
}
const RARITY: Record<string, string> = { COMMON: "Común", UNCOMMON: "Infrecuente", RARE: "Rara", RARE_HOLO: "Rara holo" };
</script>

<template>
  <section>
    <header class="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-6">
      <div>
        <h2 class="mp-h2">Poder de cartas</h2>
        <p class="mp-lede mt-3">
          Cada carta vale de 0 a 100. El tier de un mazo sale del promedio de sus 8 mejores Pokémon:
          <template v-for="([t, min], i) in thresholds" :key="t"><b :style="{ color: MP_TIER_COLOR[t] }">{{ t }}</b> desde {{ min }}{{ i < thresholds.length - 1 ? ", " : "" }}</template>; bajo eso, C. Los Entrenadores no suman. El poder también fija el precio en el GTS; si una carta muestra «tier», esa es la nota que cuenta para el mazo hasta que cambies su poder.
        </p>
      </div>
      <div class="flex flex-wrap gap-2 shrink-0">
        <button v-for="s in SETS" :key="s.key" type="button" class="mp-chip" :class="setKey === s.key ? 'is-on' : ''" @click="setKey = s.key">{{ s.label }}</button>
      </div>
    </header>

    <div class="grid xl:grid-cols-[1fr_340px] gap-6 items-start">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2 mb-4">
          <input v-model="q" type="search" placeholder="Buscar carta" class="mp-input !w-[220px]" aria-label="Buscar carta" />
          <button type="button" class="mp-chip" :class="onlyZero ? 'is-on' : ''" @click="onlyZero = !onlyZero">Solo sin poder</button>
          <button type="button" class="mp-chip" :class="sort === 'power' ? 'is-on' : ''" @click="sort = sort === 'power' ? 'number' : 'power'">Ordenar por poder</button>
          <button v-if="setKey === 'jungle'" type="button" class="mp-btn !h-9 ml-auto" @click="applySuggested">Usar sugerido (Tier 1, 2 y 3)</button>
        </div>

        <p v-if="loadError" class="mp-card p-6 text-[#FF8BA0]">{{ loadError }}</p>
        <div v-else-if="loading" class="grid gap-2"><div v-for="n in 8" :key="n" class="mp-skel h-14" /></div>
        <ul v-else class="mp-card divide-y divide-white/[0.06]">
          <li v-if="!shown.length" class="p-6 text-white/50">Ninguna carta coincide con el filtro.</li>
          <li
            v-for="c in shown" :key="c.id"
            class="tr-row grid grid-cols-[40px_1fr_64px] sm:grid-cols-[40px_minmax(150px,1fr)_minmax(160px,1.3fr)_64px] gap-x-4 gap-y-1 items-center px-4 py-2.5"
            :class="powerDraft[c.id] != null ? 'bg-aqua/[0.04]' : ''"
          >
            <img :src="cardImg(c.img)" alt="" class="w-10 rounded-[3px]" loading="lazy" @error="onCardImgError($event, c.img)" />
            <div class="min-w-0">
              <p class="font-display font-bold leading-tight truncate">{{ c.name }}</p>
              <p class="mp-num text-[0.7rem] text-white/40">
                #{{ c.number }} · {{ RARITY[c.rarity] ?? c.rarity }}
                <template v-if="powerDraft[c.id] != null"> · antes {{ c.power }}</template>
                <b v-else-if="c.tier_power && c.tier_power !== c.power" class="text-white/70"> · tier {{ c.tier_power }}</b>
              </p>
            </div>
            <input
              type="range" min="0" max="100" step="1" :value="powerOf(c)"
              class="mp-range col-span-3 sm:col-span-1 order-last sm:order-none"
              :style="{ '--fill': `${powerOf(c)}%`, '--tint': MP_TIER_COLOR[band(powerOf(c))] }"
              :aria-label="`Poder de ${c.name}`"
              @input="setPower(c, +($event.target as HTMLInputElement).value)"
            />
            <div class="flex items-center justify-end gap-1.5">
              <span class="w-2 h-2 rounded-full shrink-0" :style="{ background: MP_TIER_COLOR[band(powerOf(c))] }" aria-hidden="true" />
              <input
                type="number" min="0" max="100" :value="powerOf(c)"
                class="mp-input mp-num !h-9 !w-[52px] !px-1.5 text-center"
                :aria-label="`Poder de ${c.name}, número`"
                @change="setPower(c, +($event.target as HTMLInputElement).value)"
              />
            </div>
          </li>
        </ul>
      </div>

      <!-- Impacto -->
      <aside class="mp-card p-5 xl:sticky xl:top-28">
        <div class="flex items-center justify-between">
          <h3 class="font-display font-black italic uppercase text-xl">Mazos guardados</h3>
          <span v-if="impactBusy" class="text-xs text-white/40">calculando…</span>
        </div>
        <p class="text-sm text-white/50 mt-1">
          {{ impact ? `${impact.total} mazos de jugadores y de la comunidad.` : "Cargando…" }}
          <template v-if="totalDraft"> Barra clara: ahora. Barra de color: con tu borrador.</template>
        </p>
        <div class="grid grid-cols-5 gap-3 h-[150px] mt-5 items-end" role="img" :aria-label="impact ? MP_TIER_ORDER.map((t) => `${t}: ${impact!.now[t]} ahora, ${impact!.draft[t]} con el borrador`).join('; ') : ''">
          <div v-for="t in MP_TIER_ORDER" :key="t" class="h-full flex items-end justify-center gap-[2px]" :title="impact ? `${t}: ${impact.now[t]} → ${impact.draft[t]}` : t">
            <div class="w-[38%] rounded-t-[4px] bg-white/15" style="height: 0" :data-h="impact ? (impact.now[t] / maxCount) * 100 : 0" />
            <div class="w-[38%] rounded-t-[4px]" style="height: 0" :style="{ background: MP_TIER_COLOR[t] }" :data-h="impact ? (impact.draft[t] / maxCount) * 100 : 0" />
          </div>
        </div>
        <div class="grid grid-cols-5 gap-3 mt-2 text-center">
          <div v-for="t in MP_TIER_ORDER" :key="t">
            <p class="font-display font-black italic text-lg" :style="{ color: MP_TIER_COLOR[t] }">{{ t }}</p>
            <p class="mp-num text-[0.72rem] text-white/55">{{ impact?.now[t] ?? "–" }}<template v-if="impact && impact.now[t] !== impact.draft[t]"> → <b class="text-white">{{ impact.draft[t] }}</b></template></p>
          </div>
        </div>
        <div v-if="impact?.moved.length" class="mt-5 border-t border-white/10 pt-4">
          <p class="text-sm text-white/60 mb-2">Cambian de tier:</p>
          <ul class="max-h-[220px] overflow-auto pr-1 space-y-1.5 text-sm">
            <li v-for="m in impact.moved" :key="m.id" class="flex justify-between gap-3">
              <span class="truncate">{{ m.name }} <span class="text-white/35">· {{ m.src }}</span></span>
              <span class="mp-num shrink-0"><span :style="{ color: MP_TIER_COLOR[m.from] }">{{ m.from }}</span> → <span :style="{ color: MP_TIER_COLOR[m.to] }">{{ m.to }}</span></span>
            </li>
          </ul>
        </div>
        <button type="button" class="mp-btn w-full mt-5" @click="emit('simulate')">Probar un mazo en el simulador</button>
      </aside>
    </div>

    <ModDock :count="changes" :busy="saving" :can-write="canWrite" :what="`los tiers de todos los mazos con cartas de ${setKey === 'base' ? 'Base Set' : 'Jungla'}`" @discard="discard" @save="save" />
    <ModToast ref="toast" />
  </section>
</template>
