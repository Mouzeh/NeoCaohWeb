<script setup lang="ts">
import gsap from "gsap";

const { call } = useModPanel();
type Row = { day: string; type?: string; amount?: number; n: number };
type Eco = {
  days: number;
  totals: { users: number; coins: number; gems: number; median: number; p90: number; top10_share: number };
  top: { username: string; coins: number; gems: number }[];
  buckets: { from: number; to: number | null; n: number }[];
  flow: Required<Row>[]; by_type: { type: string; amount: number; n: number }[];
  signups: Row[]; matches: Row[]; supply: { day: string; coins: number; gems: number; users: number }[];
};
const days = ref(30);
const data = ref<Eco | null>(null);
const err = ref("");
async function load() {
  err.value = "";
  try { data.value = await call<Eco>(`/economy?days=${days.value}`); } catch (e: any) { err.value = e.message; }
}
onMounted(load);
watch(days, load);

// Nombres de los movimientos del registro
const TYPE: Record<string, string> = {
  BUY_PACK: "Sobres", BUY_DECK: "Mazos armados", BUY_CARD: "Cartas sueltas", BUY_OFFER: "Ofertas", BUY_SLOT: "Espacios de mazo",
  BUY_COIN: "Monedas de lanzamiento", BUY_SLEEVE: "Fundas", BUY_PREMIUM_PASS: "Pase premium", BUY_PLAYMAT: "Tapetes", BUY_AVATAR: "Avatares",
  GTS_SALE: "Ventas en el GTS", XMAS_PRIZE: "Premios de Navidad", MAIL_REWARD: "Premios del buzón", MOD_REWARD: "Premios de mods",
  MOD_GIFT: "Regalos de mods", MOD_ADJUST: "Ajustes de mods", OPEN_PACK: "Sobres abiertos", OPEN_DECK: "Mazos abiertos", TOKEN_REDEEM: "Fichas canjeadas",
  ESTADIO_BET: "Hipódromo: apuestas", ESTADIO_WIN: "Hipódromo: premios", ESTADIO_REFUND: "Hipódromo: devoluciones",
};
const tname = (t: string) => TYPE[t] ?? t.toLowerCase().replace(/_/g, " ");
const n = (v: number) => Math.round(v).toLocaleString("es-CL");
const k = (v: number) => (v >= 1000 ? `${+(v / 1000).toFixed(1)} mil` : String(v));
const short = (d: string) => { const [, m, dd] = d.split("-"); return `${+dd}/${+m}`; };

// Días seguidos del rango (los vacíos en 0)
const dayList = computed(() => {
  const out: string[] = [];
  const end = new Date(); end.setUTCHours(0, 0, 0, 0);
  for (let i = days.value - 1; i >= 0; i--) out.push(new Date(end.getTime() - i * 864e5).toISOString().slice(0, 10));
  return out;
});
const flowItems = computed(() => {
  const by: Record<string, { up: number; down: number; parts: string[] }> = {};
  for (const r of data.value?.flow ?? []) {
    if (!r.amount) continue;
    const d = (by[r.day] ??= { up: 0, down: 0, parts: [] });
    if (r.amount > 0) d.up += r.amount; else d.down += r.amount;
    d.parts.push(`${tname(r.type)}: ${r.amount > 0 ? "+" : ""}${n(r.amount)}`);
  }
  return dayList.value.map((day) => {
    const d = by[day];
    return { label: short(day), up: d?.up ?? 0, down: d?.down ?? 0, tip: d ? [`Entran +${n(d.up)}`, `Salen ${n(d.down)}`, ...d.parts.slice(0, 6)] : ["Sin movimientos"] };
  });
});
const totalsFlow = computed(() => {
  let up = 0, down = 0;
  for (const r of data.value?.by_type ?? []) { if (r.amount > 0) up += r.amount; else down += r.amount; }
  return { up, down };
});
const matchItems = computed(() => {
  const m = Object.fromEntries((data.value?.matches ?? []).map((r) => [r.day, r.n]));
  const s = Object.fromEntries((data.value?.signups ?? []).map((r) => [r.day, r.n]));
  return dayList.value.map((day) => ({ label: short(day), up: m[day] ?? 0, tip: [`${m[day] ?? 0} partidas`, `${s[day] ?? 0} cuentas nuevas`] }));
});
const supplyPoints = computed(() => (data.value?.supply ?? []).map((r) => ({ label: short(r.day), value: r.coins })));
const bucketItems = computed(() => (data.value?.buckets ?? []).map((b) => ({
  label: b.to == null ? `${k(b.from)}+` : `${k(b.from)}–${k(b.to)}`, up: b.n, tip: [`${b.n} jugadores`, b.to == null ? `${n(b.from)} monedas o más` : `de ${n(b.from)} a ${n(b.to - 1)} monedas`],
})));

// Cifras que cuentan hasta su valor
const kpiRoot = ref<HTMLElement | null>(null);
watch(data, async () => {
  await nextTick();
  if (!kpiRoot.value) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  kpiRoot.value.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
    const to = +el.dataset.count!; const suf = el.dataset.suffix ?? "";
    if (reduce) { el.textContent = n(to) + suf; return; }
    const o = { v: 0 };
    gsap.to(o, { v: to, duration: 1.1, ease: "power3.out", onUpdate: () => (el.textContent = n(o.v) + suf) });
  });
});
</script>

<template>
  <section>
    <header class="flex flex-col xl:flex-row xl:items-end justify-between gap-6 mb-6">
      <div>
        <h2 class="mp-h2">Economía</h2>
        <p class="mp-lede mt-3">
          Monedas de todos los jugadores y lo que se mueve en el registro de transacciones: compras en la tienda, ventas del GTS, premios del buzón y de los mods. Las monedas de partidas y misiones no quedan en ese registro.
        </p>
      </div>
      <div class="flex gap-2 shrink-0" role="group" aria-label="Rango">
        <button v-for="d in [7, 30, 90]" :key="d" type="button" class="mp-chip" :class="days === d ? 'is-on' : ''" @click="days = d">{{ d }} días</button>
      </div>
    </header>

    <p v-if="err" class="mp-card p-6 text-[#FF8BA0]">{{ err }} <button class="mp-btn ml-3" @click="load">Reintentar</button></p>
    <div v-else-if="!data" class="grid gap-4"><div class="mp-skel h-28" /><div class="mp-skel h-64" /></div>

    <template v-else>
      <!-- Cifras -->
      <div ref="kpiRoot" class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="mp-card p-5">
          <p class="text-sm text-white/50">Monedas en circulación</p>
          <p class="mp-num text-[2rem] leading-tight mt-1" :data-count="data.totals.coins">0</p>
          <p class="text-xs text-white/40 mt-1">{{ n(data.totals.gems) }} gemas</p>
        </div>
        <div class="mp-card p-5">
          <p class="text-sm text-white/50">Mediana por jugador</p>
          <p class="mp-num text-[2rem] leading-tight mt-1" :data-count="data.totals.median">0</p>
          <p class="text-xs text-white/40 mt-1">el 10 % más rico tiene {{ n(data.totals.p90) }} o más</p>
        </div>
        <div class="mp-card p-5">
          <p class="text-sm text-white/50">En manos de los 10 más ricos</p>
          <p class="mp-num text-[2rem] leading-tight mt-1" :data-count="Math.round(data.totals.top10_share * 100)" data-suffix=" %">0</p>
          <p class="text-xs text-white/40 mt-1">de todas las monedas</p>
        </div>
        <div class="mp-card p-5">
          <p class="text-sm text-white/50">Cuentas</p>
          <p class="mp-num text-[2rem] leading-tight mt-1" :data-count="data.totals.users">0</p>
          <p class="text-xs text-white/40 mt-1">{{ (data.signups ?? []).reduce((a, r) => a + r.n, 0) }} nuevas en {{ data.days }} días</p>
        </div>
      </div>

      <!-- Flujo diario -->
      <div class="mp-card p-5 md:p-6 mt-4">
        <div class="flex flex-wrap items-start justify-between gap-4 mb-4">
          <div>
            <h3 class="font-display font-black italic uppercase text-xl">Monedas que entran y salen, por día</h3>
            <p class="text-sm text-white/50">Arriba lo que reciben los jugadores; abajo lo que gastan. Pasa el cursor por un día para ver el detalle.</p>
          </div>
          <div class="flex gap-4 text-sm">
            <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-[3px] bg-[#2FB5A4]" />Entran <b class="mp-num">+{{ n(totalsFlow.up) }}</b></span>
            <span class="flex items-center gap-2"><span class="w-3 h-3 rounded-[3px] bg-[#FF4F6D]" />Salen <b class="mp-num">{{ n(totalsFlow.down) }}</b></span>
          </div>
        </div>
        <ModBars :items="flowItems" up-color="#2FB5A4" down-color="#FF4F6D" :height="260" />
      </div>

      <div class="grid lg:grid-cols-2 gap-4 mt-4">
        <div class="mp-card p-5 md:p-6">
          <h3 class="font-display font-black italic uppercase text-xl">Monedas en circulación</h3>
          <p class="text-sm text-white/50 mb-4">Una foto por día del total de todos los jugadores.</p>
          <ModLine v-if="supplyPoints.length > 1" :points="supplyPoints" color="#7A68F2" />
          <p v-else class="text-white/45 text-sm py-10 text-center">El servidor guarda una foto al día desde hoy: la línea aparece mañana.</p>
        </div>
        <div class="mp-card p-5 md:p-6">
          <h3 class="font-display font-black italic uppercase text-xl">Partidas por día</h3>
          <p class="text-sm text-white/50 mb-4">Incluye el detalle de cuentas nuevas al pasar el cursor.</p>
          <ModBars :items="matchItems" up-color="#7A68F2" :height="200" />
        </div>
        <div class="mp-card p-5 md:p-6">
          <h3 class="font-display font-black italic uppercase text-xl">Cuántas monedas tiene cada jugador</h3>
          <p class="text-sm text-white/50 mb-4">Jugadores por tramo de monedas.</p>
          <ModBars :items="bucketItems" up-color="#7A68F2" :height="200" />
        </div>
        <div class="mp-card p-5 md:p-6">
          <h3 class="font-display font-black italic uppercase text-xl">Los 10 con más monedas</h3>
          <ol class="mt-3 space-y-1.5">
            <li v-for="(u, i) in data.top" :key="u.username" class="flex items-center justify-between gap-3 text-sm">
              <span class="truncate"><span class="mp-num text-white/35 mr-2">{{ i + 1 }}</span>{{ u.username }}</span>
              <span class="mp-num">{{ n(u.coins) }}</span>
            </li>
          </ol>
        </div>
      </div>

      <!-- Tabla -->
      <div class="mp-card p-5 md:p-6 mt-4 overflow-x-auto">
        <h3 class="font-display font-black italic uppercase text-xl mb-3">Por tipo de movimiento · {{ data.days }} días</h3>
        <table class="w-full text-sm">
          <thead><tr class="text-left text-white/45"><th class="font-normal py-2">Movimiento</th><th class="font-normal py-2 text-right">Veces</th><th class="font-normal py-2 text-right">Monedas</th></tr></thead>
          <tbody>
            <tr v-for="r in data.by_type" :key="r.type" class="border-t border-white/[0.06]">
              <td class="py-2">{{ tname(r.type) }}</td>
              <td class="py-2 text-right mp-num text-white/70">{{ n(r.n) }}</td>
              <td class="py-2 text-right mp-num" :class="r.amount > 0 ? 'text-[#5FE3D2]' : r.amount < 0 ? 'text-[#FF8BA0]' : 'text-white/40'">{{ r.amount > 0 ? "+" : "" }}{{ n(r.amount) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </section>
</template>
