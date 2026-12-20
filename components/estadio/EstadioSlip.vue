<script setup lang="ts">
// Boleto: arma la apuesta del tipo elegido y muestra lo que ya se apostó en esta carrera.
import type { EstRace, EstState, EstTicket } from "~/composables/useEstadio";

const props = defineProps<{
  race: EstRace; state: EstState; pick: { kind: string; sel: string[] };
  loggedIn: boolean; busy: boolean; error: string; now: number;
}>();
const emit = defineEmits<{
  (e: "kind", kind: string): void;
  (e: "bet", kind: string, sel: string[], amount: number): void;
  (e: "cancel", kind: string): void;
  (e: "clear"): void;
}>();

const KINDS = [
  { k: "win", label: "Ganador", hint: "Que llegue primero" },
  { k: "place", label: "Podio", hint: "Que llegue entre los 3 primeros" },
  { k: "exacta", label: "Exacta", hint: "El 1º y el 2º, en ese orden" },
];
const R = computed(() => props.state.rules);
const amount = ref(100);
const n = (v: number) => Math.round(v).toLocaleString("es-CL");
const horse = (id: string) => props.race.field.find((h) => h.id === id);
const mine = computed(() => Object.fromEntries((props.race.mine ?? []).map((t) => [t.kind, t])) as Record<string, EstTicket>);
const current = computed(() => mine.value[props.pick.kind]);
const locked = computed(() => props.now >= props.race.lock_at);
const coins = computed(() => props.state.me?.coins ?? 0);
const ready = computed(() => (props.pick.kind === "exacta" ? props.pick.sel.length === 2 : props.pick.sel.length === 1));
const selLabel = (kind: string, sel: string) =>
  kind === "exacta" ? sel.split(">").map((id, i) => `${i + 1}º ${horse(id)?.name ?? id}`).join(" · ") : horse(sel)?.name ?? sel;

// Si ya hay boleto de este tipo, parte con esa apuesta
watch(() => [props.pick.kind, current.value?.amount], () => {
  if (current.value) amount.value = current.value.amount;
}, { immediate: true });

const clamp = (v: number) => Math.min(R.value.max, Math.max(R.value.min, Math.round(v / R.value.step) * R.value.step));
const add = (d: number) => { amount.value = clamp(amount.value + d); };
// Diferencia que se cobra (o devuelve) contra el boleto que ya tiene
const diff = computed(() => amount.value - (current.value?.amount ?? 0));

/** Cuánto cobraría si acierta, con el pozo de ahora más esta apuesta */
const estimate = computed(() => {
  const a = amount.value, take = 1 - R.value.take, minR = a * R.value.min_return;
  const r = props.race;
  if (!ready.value) return null;
  if (props.pick.kind === "win") {
    const h = horse(props.pick.sel[0])!;
    const own = current.value?.sel === h.id ? current.value.amount : 0;
    const W = h.bet_win - own + a;
    const net = (r.pools.win - (current.value?.amount ?? 0) + a) * take + r.carry.win;
    const pay = Math.max(minR, (a / W) * net) * (h.shiny ? 2 : 1);
    return { pay, note: h.shiny ? "incluye el doble del shiny" : "" };
  }
  if (props.pick.kind === "place") {
    const h = horse(props.pick.sel[0])!;
    const own = current.value?.sel === h.id ? current.value.amount : 0;
    const W = h.bet_place - own + a;
    const net = (r.pools.place - (current.value?.amount ?? 0) + a) * take + r.carry.place;
    return { pay: Math.max(minR, (a / W) * (net / 3)), note: "aprox.: depende de quiénes más llegan al podio" };
  }
  const net = (r.pools.exacta - (current.value?.amount ?? 0) + a) * take + r.carry.exacta;
  return { pay: Math.max(minR, net), note: "si eres el único que acierta" };
});

const packs = computed(() => {
  const k = props.pick.kind;
  const min = R.value.pack_min[k] ?? 100;
  const qty = R.value.packs[k] ?? 1;
  return { ok: amount.value >= min, min, qty };
});

const canSubmit = computed(() => props.loggedIn && ready.value && !props.busy && props.race.status === "open"
  && (!current.value || current.value.sel !== props.pick.sel.join(">") || amount.value !== current.value.amount)
  && diff.value <= coins.value);
const submitText = computed(() => {
  if (!current.value) return `Apostar ${n(amount.value)}`;
  if (current.value.sel !== props.pick.sel.join(">")) return "Cambiar boleto";
  return diff.value > 0 ? `Subir a ${n(amount.value)}` : `Bajar a ${n(amount.value)}`;
});
</script>

<template>
  <section class="slip" aria-label="Tu boleto">
    <header class="slip-top">
      <div>
        <p class="slip-title">Boleto</p>
        <p class="slip-sub">Carrera {{ race.id }} · {{ race.dist_name }} {{ race.meters }} m</p>
      </div>
      <p v-if="loggedIn" class="slip-coins"><strong>{{ n(coins) }}</strong> monedas</p>
    </header>

    <div class="kinds" role="tablist">
      <button
        v-for="k in KINDS" :key="k.k" role="tab" :aria-selected="pick.kind === k.k"
        class="kind" :class="{ on: pick.kind === k.k }" @click="emit('kind', k.k)"
      >
        {{ k.label }}
        <span v-if="mine[k.k]" class="dot" aria-label="ya apostaste" />
      </button>
    </div>
    <p class="hint">{{ KINDS.find((k) => k.k === pick.kind)?.hint }}</p>

    <div class="sel">
      <template v-if="pick.sel.length">
        <p v-for="(id, i) in pick.sel" :key="id" class="sel-row">
          <span class="cloth" :style="{ background: horse(id)?.color, color: ['#F4F1EA', '#F5C518'].includes(horse(id)?.color ?? '') ? '#100D26' : '#fff' }">{{ horse(id)?.gate }}</span>
          <span class="sel-name">{{ pick.kind === "exacta" ? `${i + 1}º ` : "" }}{{ horse(id)?.name }}</span>
        </p>
        <p v-if="pick.kind === 'exacta' && pick.sel.length === 1" class="hint">Ahora elige el 2º en el programa.</p>
        <button class="link" @click="emit('clear')">Quitar selección</button>
      </template>
      <p v-else class="hint">Elige un Rapidash en el programa.</p>
    </div>

    <div v-if="race.status === 'open'" class="amount">
      <label for="amt">Monedas</label>
      <div class="amt-row">
        <button class="step" :disabled="locked && !!current" aria-label="Bajar 50" @click="add(-50)">−</button>
        <input id="amt" v-model.number="amount" type="number" inputmode="numeric" :min="R.min" :max="R.max" :step="R.step" @change="amount = clamp(amount)" />
        <button class="step" aria-label="Subir 50" @click="add(50)">+</button>
      </div>
      <div class="quick">
        <button v-for="q in [100, 500, 1000, 5000]" :key="q" @click="amount = clamp(q)">{{ n(q) }}</button>
      </div>
    </div>

    <div v-if="estimate && race.status === 'open'" class="est">
      <p>Si aciertas cobras <strong>≈ {{ n(estimate.pay) }}</strong></p>
      <p v-if="estimate.note" class="hint">{{ estimate.note }}</p>
      <p class="gift" :class="{ off: !packs.ok }">
        <template v-if="packs.ok">La casa invita: {{ packs.qty }} sobre{{ packs.qty > 1 ? "s" : "" }} de Base Set si aciertas</template>
        <template v-else>Desde {{ n(packs.min) }} monedas, la casa te regala {{ packs.qty }} sobre{{ packs.qty > 1 ? "s" : "" }} de Base Set si aciertas</template>
      </p>
    </div>

    <p v-if="error" class="err" role="alert">{{ error }}</p>

    <template v-if="race.status === 'open'">
      <NuxtLink v-if="!loggedIn" to="/entrar?volver=/estadio" class="go">Entra para apostar</NuxtLink>
      <button v-else class="go" :disabled="!canSubmit" @click="emit('bet', pick.kind, pick.sel, amount)">
        {{ busy ? "Apostando…" : diff > coins ? "No te alcanzan las monedas" : submitText }}
      </button>
      <p v-if="locked" class="hint center">Último tramo: ya no se cambia de Rapidash ni se cancela; solo se puede subir.</p>
    </template>

    <div v-if="race.mine?.length" class="mine">
      <p class="mine-title">Tus boletos de esta carrera</p>
      <div v-for="t in race.mine" :key="t.kind" class="mine-row">
        <span class="mine-kind">{{ state.kinds[t.kind] }}</span>
        <span class="mine-sel">{{ selLabel(t.kind, t.sel) }}</span>
        <span class="mine-amt">{{ n(t.amount) }}</span>
        <span v-if="race.status === 'done'" class="mine-res" :class="{ won: t.payout > 0 }">
          {{ t.payout > 0 ? `+${n(t.payout)}${t.packs ? ` y ${t.packs} sobre${t.packs > 1 ? "s" : ""}` : ""}` : "No acertó" }}
        </span>
        <button v-else-if="race.status === 'open' && !locked" class="link" @click="emit('cancel', t.kind)">Cancelar</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.slip {
  position: relative; padding: 22px 22px 26px; border-radius: 6px; color: #231A12; background: #EFE3C4;
  box-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.6);
  -webkit-mask: radial-gradient(circle 7px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat,
                radial-gradient(circle 7px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat;
          mask: radial-gradient(circle 7px at 0 50%, transparent 98%, #000) left / 51% 100% no-repeat,
                radial-gradient(circle 7px at 100% 50%, transparent 98%, #000) right / 51% 100% no-repeat;
}
.slip-top { display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; padding-bottom: 14px; border-bottom: 2px dashed rgba(35, 26, 18, 0.25); }
.slip-title { font: 900 italic 34px/0.9 "Barlow Condensed", sans-serif; color: #C2361C; }
.slip-sub { margin-top: 4px; font-size: 13px; color: rgba(35, 26, 18, 0.65); }
.slip-coins { font-size: 13px; color: rgba(35, 26, 18, 0.7); }
.slip-coins strong { font: 800 22px/1 "Barlow Condensed", sans-serif; color: #231A12; font-variant-numeric: tabular-nums; }
.kinds { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; margin-top: 16px; padding: 4px; border-radius: 999px; background: rgba(35, 26, 18, 0.08); }
.kind { position: relative; padding: 8px 4px; border-radius: 999px; font: 800 16px/1 "Barlow Condensed", sans-serif; color: rgba(35, 26, 18, 0.7); }
.kind.on { background: #231A12; color: #EFE3C4; }
.kind:focus-visible, .go:focus-visible, .quick button:focus-visible, .step:focus-visible, .link:focus-visible { outline: 2px solid #C2361C; outline-offset: 2px; }
.dot { position: absolute; top: 5px; right: 10px; width: 6px; height: 6px; border-radius: 50%; background: #C2361C; }
.hint { margin-top: 8px; font-size: 13px; color: rgba(35, 26, 18, 0.6); }
.hint.center { text-align: center; }
.sel { margin-top: 14px; min-height: 52px; }
.sel-row { display: flex; align-items: center; gap: 10px; margin-top: 6px; }
.sel-name { font: 800 21px/1.05 "Barlow Condensed", sans-serif; }
.cloth { display: inline-grid; place-items: center; flex: none; width: 30px; height: 26px; border-radius: 4px; font: 900 17px/1 "Barlow Condensed", sans-serif; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.15); }
.link { margin-top: 6px; font-size: 13px; text-decoration: underline; color: rgba(35, 26, 18, 0.65); }
.amount { margin-top: 16px; }
.amount label { font-size: 13px; color: rgba(35, 26, 18, 0.65); }
.amt-row { display: grid; grid-template-columns: 44px 1fr 44px; gap: 6px; margin-top: 6px; }
.amt-row input { width: 100%; padding: 8px; border-radius: 10px; border: 2px solid rgba(35, 26, 18, 0.2); background: #F7EFD9; text-align: center; font: 900 26px/1 "Barlow Condensed", sans-serif; color: #231A12; font-variant-numeric: tabular-nums; }
.amt-row input:focus { outline: none; border-color: #C2361C; }
.step { border-radius: 10px; background: rgba(35, 26, 18, 0.1); font: 800 22px/1 "Barlow Condensed", sans-serif; }
.step:disabled { opacity: 0.35; }
.quick { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 6px; }
.quick button { padding: 6px 0; border-radius: 8px; background: rgba(35, 26, 18, 0.07); font: 700 15px/1 "Barlow Condensed", sans-serif; }
.est { margin-top: 16px; padding: 12px 14px; border-radius: 10px; background: rgba(35, 26, 18, 0.06); }
.est strong { font: 900 24px/1 "Barlow Condensed", sans-serif; color: #C2361C; font-variant-numeric: tabular-nums; }
.gift { margin-top: 8px; font-size: 13.5px; font-weight: 600; color: #1F6B45; }
.gift.off { font-weight: 400; color: rgba(35, 26, 18, 0.6); }
.err { margin-top: 12px; font-size: 14px; color: #B3261E; }
.go { display: block; width: 100%; margin-top: 16px; padding: 14px; border-radius: 999px; background: #C2361C; color: #FFF6E4; text-align: center; font: 900 20px/1 "Barlow Condensed", sans-serif; letter-spacing: 0.02em; transition: background-color 0.15s, transform 0.15s; }
.go:hover:not(:disabled) { background: #A82B14; transform: translateY(-1px); }
.go:disabled { opacity: 0.45; cursor: not-allowed; }
.mine { margin-top: 18px; padding-top: 14px; border-top: 2px dashed rgba(35, 26, 18, 0.25); }
.mine-title { font-size: 13px; color: rgba(35, 26, 18, 0.65); }
.mine-row { display: grid; grid-template-columns: 64px 1fr auto; gap: 2px 10px; align-items: baseline; margin-top: 8px; font-size: 14px; }
.mine-kind { font: 800 15px/1 "Barlow Condensed", sans-serif; color: #C2361C; }
.mine-amt { font-weight: 700; font-variant-numeric: tabular-nums; }
.mine-res, .mine-row .link { grid-column: 2 / -1; margin-top: 0; justify-self: start; }
.mine-res { color: rgba(35, 26, 18, 0.55); }
.mine-res.won { color: #1F6B45; font-weight: 700; }
</style>
