<script setup lang="ts">
import gsap from "gsap";
import { cardImg, onCardImgError, MP_TIER_COLOR, MP_TIER_ORDER, type TierExplain } from "~/composables/useModPanel";

const { call, powerDraft } = useModPanel();

// ── Elegir mazo ──
type DeckRow = { id: string; name: string; src: string; cards: string[]; tier: string };
const q = ref("");
const decks = ref<DeckRow[]>([]);
const decksBusy = ref(false);
let qTimer: ReturnType<typeof setTimeout> | undefined;
async function searchDecks() {
  decksBusy.value = true;
  try { decks.value = (await call<{ decks: DeckRow[] }>(`/decks?q=${encodeURIComponent(q.value)}`)).decks; } catch (_) {}
  decksBusy.value = false;
}
watch(q, () => { clearTimeout(qTimer); qTimer = setTimeout(searchDecks, 350); });
onMounted(searchDecks);

const deckName = ref("");
const cards = ref<string[]>([]);
const pasted = ref("");
const pasteError = ref("");
function pick(d: DeckRow) { deckName.value = d.name; cards.value = d.cards; }
// Acepta: ["id", …], una carta por línea o "4 id"
function usePasted() {
  pasteError.value = "";
  const t = pasted.value.trim();
  let ids: string[] = [];
  try {
    if (t.startsWith("[")) ids = JSON.parse(t);
    else for (const line of t.split(/\n+/)) {
      const m = line.trim().match(/^(\d+)\s*[x×]?\s+([a-z0-9_\-]+)$/i);
      if (m) ids.push(...Array(+m[1]).fill(m[2])); else if (line.trim()) ids.push(line.trim());
    }
  } catch { pasteError.value = "No se entiende la lista. Usa una carta por línea, como «4 bs_scyther»."; return; }
  if (!ids.length) { pasteError.value = "La lista está vacía."; return; }
  deckName.value = "Mazo pegado"; cards.value = ids.slice(0, 80);
}

// ── Resultado ──
const result = ref<{ now: TierExplain; draft: TierExplain | null } | null>(null);
const simError = ref("");
let sTimer: ReturnType<typeof setTimeout> | undefined;
async function simulate() {
  if (!cards.value.length) return;
  simError.value = "";
  try {
    const hasDraft = Object.keys(powerDraft.value).length > 0;
    result.value = await call("/simulate", { method: "POST", body: { cards: cards.value, draft: hasDraft ? powerDraft.value : null } });
  } catch (e: any) { simError.value = e.message; }
}
watch([cards, powerDraft], () => { clearTimeout(sTimer); sTimer = setTimeout(simulate, 250); }, { deep: true });

const view = computed(() => result.value?.draft ?? result.value?.now ?? null);
const thresholds = computed(() => view.value?.thresholds ?? [["SS", 71], ["S", 51], ["A", 36], ["B", 21]] as [string, number][]);
// Bandas de la regla 0–100
const bands = computed(() => {
  const asc = [...thresholds.value].reverse();   // B, A, S, SS
  const out: { t: string; from: number; to: number }[] = [{ t: "C", from: 0, to: asc[0][1] }];
  asc.forEach(([t, min], i) => out.push({ t, from: min, to: asc[i + 1]?.[1] ?? 100 }));
  return out;
});
const nextUp = computed(() => {
  const v = view.value; if (!v) return null;
  const up = [...thresholds.value].reverse().find(([, min]) => min > v.avg);
  return up ? { t: up[0], gap: up[1] - v.avg } : null;
});
const nextDown = computed(() => {
  const v = view.value; if (!v) return null;
  const cur = thresholds.value.find(([, min]) => v.avg >= min);
  return cur ? { t: MP_TIER_ORDER[MP_TIER_ORDER.indexOf(cur[0] as any) - 1], gap: v.avg - cur[1] } : null;
});

// Agujas animadas
const needleNow = ref<HTMLElement | null>(null);
const needleDraft = ref<HTMLElement | null>(null);
const tierEl = ref<HTMLElement | null>(null);
watch(result, async (r, old) => {
  await nextTick();
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const d = reduce ? 0 : 0.9;
  if (needleNow.value && r) gsap.to(needleNow.value, { left: `${r.now.avg}%`, duration: d, ease: "expo.out" });
  if (needleDraft.value && r?.draft) gsap.to(needleDraft.value, { left: `${r.draft.avg}%`, duration: d, ease: "expo.out" });
  if (tierEl.value && view.value && (old?.draft ?? old?.now)?.tier !== view.value.tier && !reduce)
    gsap.fromTo(tierEl.value, { scale: 0.6, autoAlpha: 0, rotate: -8 }, { scale: 1, autoAlpha: 1, rotate: 0, duration: 0.6, ease: "back.out(2.2)" });
});

// Ajuste rápido desde el simulador (queda en el mismo borrador que Poder de cartas)
const powerNow = (id: string) => result.value?.now.counted.find((c) => c.id === id)?.power ?? 0;
function bump(id: string, by: number) {
  const base = powerDraft.value[id] ?? powerNow(id);
  powerDraft.value = { ...powerDraft.value, [id]: Math.max(0, Math.min(100, base + by)) };
}
const counts = computed(() => {
  const m: Record<string, number> = {};
  for (const id of cards.value) m[id] = (m[id] ?? 0) + 1;
  return m;
});
const uniqueCounted = computed(() => {
  const seen = new Set<string>();
  return (view.value?.counted ?? []).filter((c) => (seen.has(c.id) ? false : (seen.add(c.id), true)));
});
</script>

<template>
  <section>
    <header class="mb-6">
      <h2 class="mp-h2">Simulador DeckCon</h2>
      <p class="mp-lede mt-3">
        Elige un mazo guardado o pega una lista. Verás su tier ahora y con tu borrador de Poder de cartas, y cuánto le falta para cambiar de tier. Puedes ajustar las cartas desde aquí: van al mismo borrador.
      </p>
    </header>

    <div class="grid xl:grid-cols-[340px_1fr] gap-6 items-start">
      <!-- Mazos -->
      <aside class="mp-card p-4">
        <input v-model="q" type="search" class="mp-input" placeholder="Buscar mazo o jugador" aria-label="Buscar mazo o jugador" />
        <ul class="mt-3 max-h-[380px] overflow-auto -mx-1 px-1 space-y-1" :aria-busy="decksBusy">
          <li v-for="d in decks" :key="d.id">
            <button type="button" class="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.06] transition-colors flex items-center justify-between gap-3" :class="deckName === d.name && cards === d.cards ? 'bg-white/[0.08]' : ''" @click="pick(d)">
              <span class="min-w-0">
                <span class="block truncate font-display font-bold">{{ d.name }}</span>
                <span class="block text-[0.75rem] text-white/40 truncate">{{ d.src }}</span>
              </span>
              <span class="font-display font-black italic shrink-0" :style="{ color: MP_TIER_COLOR[d.tier] }">{{ d.tier }}</span>
            </button>
          </li>
          <li v-if="!decks.length && !decksBusy" class="text-sm text-white/45 px-2 py-3">No hay mazos con ese nombre.</li>
        </ul>
        <details class="mt-4 border-t border-white/10 pt-3">
          <summary class="cursor-pointer font-display font-bold text-white/80">Pegar una lista</summary>
          <textarea v-model="pasted" rows="6" class="mp-input !h-auto py-2 mt-3 mp-num text-[0.8rem]" placeholder="4 bs_scyther&#10;3 lc_electrode&#10;…" aria-label="Lista de cartas" />
          <p v-if="pasteError" class="text-sm text-[#FF8BA0] mt-1">{{ pasteError }}</p>
          <button type="button" class="mp-btn mt-2" @click="usePasted">Simular esta lista</button>
        </details>
      </aside>

      <!-- Resultado -->
      <div class="min-w-0">
        <div v-if="!cards.length" class="mp-card p-10 text-center text-white/55">Elige un mazo de la lista para ver su tier.</div>
        <template v-else>
          <div class="mp-card p-5 md:p-7">
            <div class="flex flex-wrap items-start justify-between gap-6">
              <div class="min-w-0">
                <p class="text-sm text-white/50 truncate">{{ deckName }} · {{ cards.length }} cartas</p>
                <p class="mt-1 text-white/70">
                  Promedio <span class="mp-num text-white">{{ view?.avg.toFixed(1) ?? "–" }}</span>
                  <template v-if="result?.draft"> (ahora {{ result.now.avg.toFixed(1) }})</template>
                </p>
                <p v-if="view && view.tier !== view.base_tier" class="mt-2 text-sm text-[#FFD43B]">
                  Por promedio sería {{ view.base_tier }}, pero tiene 3 o más copias de una carta rota: queda en {{ view.tier }}.
                </p>
                <p v-if="nextUp" class="mt-2 text-sm text-white/60">Le faltan <b class="text-white mp-num">{{ nextUp.gap.toFixed(1) }}</b> de promedio para ser <b :style="{ color: MP_TIER_COLOR[nextUp.t] }">{{ nextUp.t }}</b>.</p>
                <p v-if="nextDown?.t" class="text-sm text-white/60">Con <b class="text-white mp-num">{{ nextDown.gap.toFixed(1) }}</b> menos bajaría a <b :style="{ color: MP_TIER_COLOR[nextDown.t] }">{{ nextDown.t }}</b>.</p>
              </div>
              <div class="text-right">
                <p class="text-xs text-white/40">{{ result?.draft ? "Con tu borrador" : "Tier" }}</p>
                <p ref="tierEl" class="font-display font-black italic leading-none text-[5.5rem]" :style="{ color: MP_TIER_COLOR[view?.tier ?? 'C'] }">{{ view?.tier ?? "–" }}</p>
                <p v-if="result?.draft && result.draft.tier !== result.now.tier" class="text-sm text-white/50">ahora <b :style="{ color: MP_TIER_COLOR[result.now.tier] }">{{ result.now.tier }}</b></p>
              </div>
            </div>

            <!-- Regla de tiers -->
            <div class="relative mt-8 mb-2" aria-hidden="true">
              <div class="flex h-4 rounded-full overflow-hidden gap-[2px]">
                <div v-for="b in bands" :key="b.t" :style="{ width: `${b.to - b.from}%`, background: MP_TIER_COLOR[b.t], opacity: 0.85 }" />
              </div>
              <div class="relative h-6 mt-1">
                <span v-for="b in bands" :key="b.t" class="absolute font-display font-black italic text-sm -translate-x-1/2" :style="{ left: `${(b.from + b.to) / 2}%`, color: MP_TIER_COLOR[b.t] }">{{ b.t }}</span>
              </div>
              <div ref="needleNow" class="absolute -top-2 h-8 w-[3px] -ml-[1.5px] rounded-full bg-white/50" style="left: 0" title="Ahora" />
              <div v-if="result?.draft" ref="needleDraft" class="absolute -top-3 h-10 w-[4px] -ml-[2px] rounded-full bg-white shadow-[0_0_0_3px_#17133A]" style="left: 0" title="Con borrador" />
            </div>
            <p class="text-xs text-white/40">{{ result?.draft ? "Línea tenue: ahora · línea blanca: con tu borrador" : "Línea: promedio del mazo" }}</p>
          </div>

          <p v-if="simError" class="text-[#FF8BA0] mt-3">{{ simError }}</p>

          <!-- Cartas que cuentan -->
          <div class="mp-card mt-5 p-4 md:p-5">
            <h3 class="font-display font-black italic uppercase text-xl mb-1">Las 20 que cuentan</h3>
            <p class="text-sm text-white/50 mb-4">Las cartas con más poder del mazo (las de 0 no cuentan). Ajusta con − y +.</p>
            <ul class="grid sm:grid-cols-2 gap-x-6 gap-y-2">
              <li v-for="c in uniqueCounted" :key="c.id" class="flex items-center gap-3">
                <img :src="cardImg(c.img || c.id)" alt="" class="w-8 rounded-[3px]" loading="lazy" @error="onCardImgError($event, c.img || c.id)" />
                <span class="min-w-0 flex-1">
                  <span class="block text-[0.85rem] font-semibold truncate"><span class="mp-num text-white/50 font-normal">{{ counts[c.id] }}×</span> {{ c.name || c.id }}</span>
                  <span class="block h-1.5 rounded-full bg-white/[0.07] mt-1 overflow-hidden"><span class="block h-full rounded-full transition-[width] duration-500" :style="{ width: `${c.power}%`, background: powerDraft[c.id] != null ? '#5FE3D2' : '#7A68F2' }" /></span>
                </span>
                <span class="flex items-center gap-1 shrink-0">
                  <button type="button" class="mp-chip !h-7 !w-7 !p-0 justify-center" :aria-label="`Bajar ${c.name || c.id}`" @click="bump(c.id, -5)">−</button>
                  <span class="mp-num w-7 text-center text-sm">{{ c.power }}</span>
                  <button type="button" class="mp-chip !h-7 !w-7 !p-0 justify-center" :aria-label="`Subir ${c.name || c.id}`" @click="bump(c.id, 5)">+</button>
                </span>
              </li>
            </ul>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>
