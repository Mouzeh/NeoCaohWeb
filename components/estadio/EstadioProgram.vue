<script setup lang="ts">
// Programa oficial: una fila por Rapidash, como el programa impreso de la hípica.
// Marca en ámbar lo que le calza con la carrera de hoy (distancia y pista).
import type { EstHorse, EstRace } from "~/composables/useEstadio";

const props = defineProps<{ race: EstRace; pick: { kind: string; sel: string[] }; canBet: boolean }>();
const emit = defineEmits<{ (e: "pick", kind: string, id: string): void }>();

const open = ref<string | null>(null);
const DIST: Record<string, string> = { sprint: "Sprint", milla: "Milla", fondo: "Fondo" };
const TRACK: Record<string, string> = { pasto: "Pasto", arena: "Arena", ceniza: "Ceniza", barro: "Barro" };
const STATS = [["vel", "Velocidad"], ["acc", "Aceleración"], ["res", "Resistencia"], ["tem", "Temple"]] as const;
const MOOD_TONE: Record<string, string> = { radiante: "#FF7A4D", normal: "rgba(255,255,255,0.6)", nervioso: "#FF7A8E", cansado: "#9A94C4" };

const fmtOdds = (n: number) => n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const n = (v: number) => v.toLocaleString("es-CL");
const ink = (c: string) => (["#F4F1EA", "#F5C518"].includes(c) ? "#100D26" : "#fff");
const fits = (h: EstHorse) => ({
  dist: h.dist === props.race.dist,
  track: h.track === props.race.track || (h.track === "barro" && props.race.rain_p >= 0.5),
});
const share = (h: EstHorse) => (props.race.pools.win ? Math.round((h.bet_win / props.race.pools.win) * 100) : 0);
const picked = (kind: string, id: string) => props.pick.kind === kind && props.pick.sel.includes(id);
const exactaPos = (id: string) => (props.pick.kind === "exacta" ? props.pick.sel.indexOf(id) + 1 : 0);
const isOpen = computed(() => props.race.status === "open");
const rivalName = (id: string | null) => props.race.field.find((x) => x.id === id)?.name;
</script>

<template>
  <div class="program">
    <div class="program-head">
      <span>N.º</span><span>Rapidash</span><span class="hide-sm">Forma</span><span class="text-right">Cuota</span><span />
    </div>

    <article
      v-for="h in race.field"
      :key="h.id"
      class="row"
      :class="{ 'row-open': open === h.id, 'row-shiny': h.shiny, 'row-picked': pick.sel.includes(h.id) }"
    >
      <button class="row-main" :aria-expanded="open === h.id" @click="open = open === h.id ? null : h.id">
        <span class="cloth" :style="{ background: h.color, color: ink(h.color) }">{{ h.gate }}</span>

        <span class="who">
          <span class="portrait" :class="{ shiny: h.shiny }" aria-hidden="true" />
          <span class="min-w-0">
            <span class="name">{{ h.name }}<span v-if="h.shiny" class="shiny-tag">shiny · paga doble</span></span>
            <span class="meta">
              <span>{{ h.style_name }}</span>
              <span :class="{ fit: fits(h).dist }">{{ DIST[h.dist] }}</span>
              <span :class="{ fit: fits(h).track }">{{ TRACK[h.track] }}</span>
              <span v-if="h.mood" :style="{ color: MOOD_TONE[h.mood] }">Ánimo {{ h.mood_name?.toLowerCase() }}</span>
            </span>
          </span>
        </span>

        <span class="form hide-sm" :aria-label="h.form.length ? `Últimos resultados: ${h.form.join(', ')}` : 'Sin carreras todavía'">
          <template v-if="h.form.length">
            <span v-for="(f, i) in h.form" :key="i" :class="{ won: f === 1, placed: f > 1 && f <= 3 }">{{ f }}</span>
          </template>
          <span v-else class="debut">Debuta</span>
        </span>

        <span class="odds">
          <strong>{{ fmtOdds(h.odds ?? h.ml_odds) }}</strong>
          <small>{{ h.odds ? `pozo · ${share(h)} %` : "estimada" }}</small>
        </span>
      </button>

      <div v-if="isOpen && canBet" class="actions">
        <button class="bet" :class="{ on: picked('win', h.id) }" @click="emit('pick', 'win', h.id)">Ganador</button>
        <button class="bet" :class="{ on: picked('place', h.id) }" @click="emit('pick', 'place', h.id)">Podio</button>
        <button class="bet bet-ex" :class="{ on: exactaPos(h.id) > 0 }" :title="'Exacta: elige el 1º y luego el 2º'" @click="emit('pick', 'exacta', h.id)">
          {{ exactaPos(h.id) ? `${exactaPos(h.id)}º` : "Exacta" }}
        </button>
      </div>

      <div v-if="open === h.id" class="detail">
        <p class="bio">{{ h.bio }}</p>
        <dl class="stats">
          <div v-for="[k, label] in STATS" :key="k">
            <dt>{{ label }}</dt>
            <dd>
              <span class="bar"><span :style="{ width: `${(h[k] - 30) / 0.7}%` }" /></span>
              <span class="num">{{ h[k] }}</span>
            </dd>
          </div>
        </dl>
        <div class="facts">
          <p><strong>{{ h.trait_name }}.</strong> {{ h.trait_note }}<template v-if="h.rival"> Su rival es {{ rivalName(h.rival) ?? "otro del establo" }}{{ rivalName(h.rival) ? ", que corre hoy" : "" }}.</template></p>
          <p>
            Probabilidad estimada: gana {{ h.chance.toLocaleString("es-CL") }} %, podio {{ h.top3.toLocaleString("es-CL") }} %.
            <template v-if="race.pools.win">En el pozo Ganador tiene {{ n(h.bet_win) }} monedas.</template>
          </p>
          <p v-if="!h.mood" class="muted">El ánimo del día se ve en el paddock, 3 horas antes del cierre.</p>
        </div>
      </div>
    </article>
  </div>
</template>

<style scoped>
.program { display: grid; gap: 6px; }
.program-head { display: grid; grid-template-columns: 44px 1fr 120px 96px; gap: 14px; padding: 0 16px 4px; font-size: 12px; color: rgba(255, 255, 255, 0.45); }
.row { border-radius: 16px; background: #1A1543; transition: background-color 0.2s; }
.row-picked { background: #241C5A; box-shadow: inset 0 0 0 1px rgba(255, 177, 59, 0.55); }
.row-shiny { background: linear-gradient(100deg, #1E2156, #1A1543 60%); }
.row-main { display: grid; grid-template-columns: 44px 1fr 120px 96px; gap: 14px; align-items: center; width: 100%; padding: 10px 16px; text-align: left; border-radius: 16px; }
.row-main:focus-visible { outline: 2px solid #5FE3D2; outline-offset: 2px; }
.cloth { display: grid; place-items: center; width: 40px; height: 34px; border-radius: 6px; font: 900 22px/1 "Barlow Condensed", sans-serif; }
.who { display: flex; align-items: center; gap: 12px; min-width: 0; }
.portrait {
  flex: none; width: 48px; height: 67px; margin: -6px 0; image-rendering: pixelated;
  background: url("/estadio/normal/Idle-Anim.png") no-repeat; background-size: 672px 537.6px; background-position: 0 -134.4px;
}
.portrait.shiny { background-image: url("/estadio/shiny/Idle-Anim.png"); filter: drop-shadow(0 0 6px rgba(159, 212, 255, 0.8)); }
.name { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; font: 800 22px/1.05 "Barlow Condensed", sans-serif; }
.shiny-tag { font: 600 12px/1 "DM Sans", sans-serif; color: #9FD4FF; }
.meta { display: flex; flex-wrap: wrap; gap: 4px 12px; margin-top: 4px; font-size: 13px; color: rgba(255, 255, 255, 0.6); }
.meta .fit { color: #FFB13B; }
.form { display: flex; gap: 4px; font: 700 17px/1 "Barlow Condensed", sans-serif; color: rgba(255, 255, 255, 0.45); }
.form .won { color: #FFB13B; }
.form .placed { color: #fff; }
.form .debut { font: 400 13px/1 "DM Sans", sans-serif; }
.odds { display: grid; justify-items: end; }
.odds strong { font: 900 30px/1 "Barlow Condensed", sans-serif; font-variant-numeric: tabular-nums; }
.odds small { font-size: 11.5px; color: rgba(255, 255, 255, 0.5); }
.actions { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 16px 12px 74px; }
.bet { padding: 7px 14px; border-radius: 999px; font: 700 15px/1 "Barlow Condensed", sans-serif; letter-spacing: 0.02em; background: rgba(255, 255, 255, 0.07); transition: background-color 0.15s, color 0.15s; }
.bet:hover { background: rgba(255, 255, 255, 0.14); }
.bet.on { background: #FFB13B; color: #100D26; }
.bet:focus-visible { outline: 2px solid #5FE3D2; outline-offset: 2px; }
.detail { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 28px; padding: 2px 16px 16px 74px; font-size: 14px; }
.bio { grid-column: 1 / -1; color: rgba(255, 255, 255, 0.75); font-style: italic; }
.stats { display: grid; gap: 6px; }
.stats div { display: grid; grid-template-columns: 92px 1fr; align-items: center; gap: 10px; }
.stats dt { color: rgba(255, 255, 255, 0.6); font-size: 13px; }
.stats dd { display: flex; align-items: center; gap: 8px; }
.bar { flex: 1; height: 6px; border-radius: 3px; background: rgba(255, 255, 255, 0.08); overflow: hidden; }
.bar span { display: block; height: 100%; border-radius: 3px; background: linear-gradient(90deg, #FF5A36, #FFB13B); }
.num { width: 22px; text-align: right; font-variant-numeric: tabular-nums; }
.facts { display: grid; gap: 8px; color: rgba(255, 255, 255, 0.8); }
.facts .muted { color: rgba(255, 255, 255, 0.5); }
@media (max-width: 720px) {
  .program-head { display: none; }
  .row-main { grid-template-columns: 36px 1fr 72px; gap: 10px; padding: 10px 12px; }
  .hide-sm { display: none; }
  .cloth { width: 34px; height: 30px; font-size: 19px; }
  .portrait { display: none; }
  .name { font-size: 19px; }
  .odds strong { font-size: 24px; }
  .actions { padding: 0 12px 12px 58px; }
  .detail { grid-template-columns: 1fr; padding: 2px 12px 14px; }
}
</style>
