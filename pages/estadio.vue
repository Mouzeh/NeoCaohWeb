<script setup lang="ts">
// Hipódromo Rapidash (neotcg.cl/estadio): carreras domingo, miércoles y viernes a las 21:00.
// Todo lo decide el servidor del juego (game/estadio/*): aquí se mira, se apuesta y se ve la carrera.
import type { EstRace, EstReplay, EstHistory, EstRank } from "~/composables/useEstadio";

usePageSeo({
  title: "Hipódromo Rapidash — NeoCaoh",
  description: "Carreras de Rapidash domingo, miércoles y viernes a las 21:00. Revisa el programa, apuesta tus monedas al pozo y gana sobres de Base Set.",
});

const account = useAccount();
const est = useEstadio();
const state = est.state;

const now = ref(Date.now());
const chosen = ref<number | null>(null);
const pick = ref<{ kind: string; sel: string[] }>({ kind: "win", sel: [] });
const busy = ref(false);
const betError = ref("");
const toast = ref("");
const history = ref<EstHistory[]>([]);
const ranking = ref<EstRank[]>([]);

// La carrera que se mira: la elegida, la que está corriendo o la próxima
const races = computed(() => state.value?.races ?? []);
const race = computed<EstRace | null>(() =>
  races.value.find((r) => r.id === chosen.value) ?? races.value.find((r) => r.status === "running") ?? races.value[0] ?? null);
const last = computed(() => state.value?.last ?? null);

// Repetición en la pista
const view = ref<{ race: EstRace; replay: EstReplay; t0: number | null } | null>(null);
const replayMode = ref<"live" | "last" | null>(null);
async function loadLive(r: EstRace) {
  if (view.value?.race.id === r.id && replayMode.value === "live") return;
  try {
    const d = await est.replay(r.id);
    view.value = { race: d.race, replay: d.replay, t0: (d.race.start_at ?? 0) - (est.serverNow() - Date.now()) };
    replayMode.value = "live";
  } catch {}
}
async function watchLast() {
  if (!last.value) return;
  const d = await est.replay(last.value.id);
  view.value = { race: d.race, replay: d.replay, t0: Date.now() + 4000 };
  replayMode.value = "last";
  if (import.meta.client) document.getElementById("pista")?.scrollIntoView({ behavior: "smooth", block: "start" });
}
watch(race, (r) => {
  if (r?.status === "running") loadLive(r);
  else if (replayMode.value === "live" && view.value?.race.id !== r?.id) { view.value = null; replayMode.value = null; }
}, { immediate: true });
// Lo que dibuja la pista
const trackRace = computed(() => view.value?.race ?? race.value ?? last.value);

async function onFinished() {
  setTimeout(async () => {
    await est.load();
    refreshSide();
  }, 2500);
}

// Reloj y consultas al servidor (más seguido cerca del cierre o durante la carrera)
let tickT: ReturnType<typeof setInterval> | undefined, pollT: ReturnType<typeof setTimeout> | undefined;
function schedulePoll() {
  clearTimeout(pollT);
  const r = race.value;
  const t = est.serverNow();
  const hot = r && (r.status === "running" || Math.abs(r.close_at - t) < 90_000);
  pollT = setTimeout(async () => { await est.load(); schedulePoll(); }, hot ? 4000 : 20000);
}
async function refreshSide() {
  try { [history.value, ranking.value] = await Promise.all([est.history(), est.ranking()]); } catch {}
}
onMounted(async () => {
  await account.restore();
  await est.load();
  refreshSide();
  schedulePoll();
  tickT = setInterval(() => { now.value = est.serverNow(); }, 1000);
});
onBeforeUnmount(() => { clearInterval(tickT); clearTimeout(pollT); });

// Selección desde el programa
function onPick(kind: string, id: string) {
  betError.value = "";
  const p = pick.value;
  if (p.kind !== kind) { pick.value = { kind, sel: [id] }; return; }
  if (kind !== "exacta") { pick.value = { kind, sel: p.sel[0] === id ? [] : [id] }; return; }
  if (p.sel.includes(id)) pick.value = { kind, sel: p.sel.filter((x) => x !== id) };
  else pick.value = { kind, sel: p.sel.length < 2 ? [...p.sel, id] : [p.sel[0], id] };
}
function onKind(kind: string) {
  betError.value = "";
  const t = race.value?.mine?.find((m) => m.kind === kind);
  pick.value = { kind, sel: t ? t.sel.split(">") : [] };
}
async function onBet(kind: string, sel: string[], amount: number) {
  if (!race.value) return;
  busy.value = true; betError.value = "";
  try {
    await est.bet(race.value.id, kind, kind === "exacta" ? sel : sel[0], amount);
    flash("Boleto listo. ¡Suerte!");
  } catch (e: any) { betError.value = e.message; }
  finally { busy.value = false; }
}
async function onCancel(kind: string) {
  if (!race.value) return;
  busy.value = true; betError.value = "";
  try { await est.cancel(race.value.id, kind); flash("Boleto cancelado: te devolvimos las monedas."); pick.value = { kind, sel: [] }; }
  catch (e: any) { betError.value = e.message; }
  finally { busy.value = false; }
}
function goSlip() { document.getElementById("boleto")?.scrollIntoView({ behavior: "smooth", block: "start" }); }
function flash(t: string) { toast.value = t; setTimeout(() => { if (toast.value === t) toast.value = ""; }, 3500); }

// Textos del tablero
const n = (v: number) => Math.round(v).toLocaleString("es-CL");
const pad = (x: number) => String(x).padStart(2, "0");
function countdown(ms: number) {
  if (ms <= 0) return "00:00:00";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86400);
  const hms = `${pad(Math.floor((s % 86400) / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
  return d ? `${d}d ${hms}` : hms;
}
const when = (ms: number) => {
  const d = new Date(ms);
  const day = d.toLocaleDateString("es-CL", { weekday: "long", timeZone: "America/Santiago" });
  const hr = d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Santiago" });
  const today = new Date(now.value).toLocaleDateString("es-CL", { timeZone: "America/Santiago" }) === d.toLocaleDateString("es-CL", { timeZone: "America/Santiago" });
  return `${today ? "hoy" : day} a las ${hr}`;
};
const pool = computed(() => (race.value ? race.value.pools.win + race.value.pools.place + race.value.pools.exacta : 0));
const carry = computed(() => (race.value ? race.value.carry.win + race.value.carry.place + race.value.carry.exacta : 0));
const shinyHorse = computed(() => race.value?.field.find((h) => h.shiny) ?? null);
const tipHorse = computed(() => race.value?.field.find((h) => h.id === race.value?.tip?.horse) ?? null);
const tipLine = computed(() => (race.value?.tip && tipHorse.value ? race.value.tip.line.replace("{h}", tipHorse.value.name) : ""));
const status = computed(() => {
  const r = race.value;
  if (!state.value) return { big: "--:--:--", small: "Cargando…" };
  if (!r) return { big: "--:--:--", small: "Sin carrera programada" };
  if (r.status === "running") {
    const t = r.start_at ?? 0;
    return now.value < t ? { big: "A LOS CAJONES", small: "Cerraron las apuestas" } : { big: "EN CARRERA", small: "Míralo en la pista" };
  }
  return { big: countdown(r.close_at - now.value), small: `Cierran ${when(r.close_at)}` };
});
const rainText = (p: number) => (p === 0 ? "Despejado" : `${Math.round(p * 100)} % lluvia`);
const medal = ["#FFB13B", "#D9D4E8", "#C98A55"];
const horseName = (r: EstRace, id: string) => r.field.find((h) => h.id === id)?.name ?? id;
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, "0")}`;
const loggedIn = computed(() => !!account.player.value);
const poolText = (p?: { total: number; carry_out: number } | null) => (!p || !p.total ? "Sin apuestas" : `Nadie acertó: ${n(p.carry_out)} pasan a la próxima`);
</script>

<template>
  <div class="estadio bg-night text-white min-h-screen">
    <!-- Encabezado + tablero -->
    <section class="head px-4 md:px-[6vw] pt-28 md:pt-32">
      <div class="max-w-[1240px] mx-auto">
        <div class="title-row">
          <div>
            <h1 class="title">Hipódromo Rapidash</h1>
            <p class="lede">
              Carreras domingo, miércoles y viernes a las 21:00. Lee el programa, apuesta tus monedas al pozo
              y, si aciertas, cobras y la casa te regala sobres de Base Set.
            </p>
          </div>
          <a href="#como" class="how-link">Cómo se juega</a>
        </div>

        <div v-if="races.length > 1" class="race-tabs" role="tablist" aria-label="Carreras abiertas">
          <button
            v-for="r in races" :key="r.id" role="tab" :aria-selected="race?.id === r.id"
            :class="{ on: race?.id === r.id }" @click="chosen = r.id; pick = { kind: 'win', sel: [] }"
          >
            Carrera {{ r.id }}<span>{{ r.extra ? "extra · " : "" }}{{ when(r.close_at) }}</span>
          </button>
        </div>

        <div class="tote" aria-live="off">
          <div class="tote-cell tote-main">
            <span class="tote-label">{{ race ? `Carrera ${race.id}${race.extra ? " · extra" : ""}` : "Hipódromo" }}</span>
            <span class="tote-big">{{ status.big }}</span>
            <span class="tote-small">{{ status.small }}</span>
          </div>
          <div class="tote-cell">
            <span class="tote-label">Pozo</span>
            <span class="tote-big">{{ n(pool) }}</span>
            <span class="tote-small">{{ race?.pools.bettors ?? 0 }} apostadores<template v-if="carry"> · +{{ n(carry) }} acumulado</template></span>
          </div>
          <div v-if="race" class="tote-cell">
            <span class="tote-label">{{ race.dist_name }}</span>
            <span class="tote-big">{{ race.meters }} m</span>
            <span class="tote-small">{{ race.rain ? "Barro: llovió" : race.track_name }}</span>
          </div>
          <div v-if="race" class="tote-cell">
            <span class="tote-label">Clima</span>
            <span class="tote-big tote-weather">{{ race.rain == null ? rainText(race.rain_p) : race.rain ? "Lluvia" : "Despejado" }}</span>
            <span class="tote-small">{{ race.rain == null ? "Pronóstico: se confirma al largar" : "Confirmado" }}</span>
          </div>
        </div>

        <p v-if="shinyHorse && race?.status === 'open'" class="shiny-banner">
          <span class="spark" aria-hidden="true" />
          Hoy corre un Rapidash shiny: si <strong>{{ shinyHorse.name }}</strong> gana, el boleto Ganador paga el doble.
        </p>
      </div>
    </section>

    <!-- Pista -->
    <section id="pista" class="px-4 md:px-[6vw] pt-6 scroll-mt-24">
      <div class="max-w-[1240px] mx-auto">
        <ClientOnly>
          <EstadioTrack v-if="trackRace" :race="trackRace" :replay="view?.replay ?? null" :t0="view?.t0 ?? null" @finished="onFinished" />
          <template #fallback><div class="track-ph" /></template>
        </ClientOnly>
        <div class="under-track">
          <p v-if="replayMode === 'last'" class="muted">Repetición de la carrera {{ view?.race.id }}.</p>
          <p v-else-if="race?.status === 'open'" class="muted">
            Los Rapidash esperan en los cajones. La carrera se ve aquí en vivo {{ when(race.close_at) }}.
          </p>
          <button v-if="last && race?.status !== 'running'" class="ghost" @click="watchLast">Ver la carrera {{ last.id }} de nuevo</button>
          <button v-if="replayMode === 'last'" class="ghost" @click="view = null; replayMode = null">Volver a los cajones</button>
        </div>
      </div>
    </section>

    <!-- Programa + boleto -->
    <section v-if="race" class="px-4 md:px-[6vw] pt-14">
      <div class="max-w-[1240px] mx-auto main-grid">
        <div>
          <div class="sec-head">
            <h2>Programa</h2>
            <p class="muted">
              {{ race.dist_name }} de {{ race.meters }} m en {{ race.track_name.toLowerCase() }}. En ámbar, lo que a cada Rapidash le calza hoy.
              <template v-if="race.status === 'open' && now < race.mood_at">El ánimo del día se revela {{ when(race.mood_at) }}.</template>
            </p>
          </div>
          <blockquote v-if="tipLine" class="tip">
            <p>«{{ tipLine }}»</p>
            <footer>{{ state?.tipster }}, pronosticador del hipódromo. Acierta a veces.</footer>
          </blockquote>
          <EstadioProgram :race="race" :pick="pick" :can-bet="race.status === 'open'" @pick="onPick" />
        </div>
        <aside id="boleto" class="slip-col">
          <EstadioSlip
            v-if="state" :race="race" :state="state" :pick="pick" :logged-in="loggedIn" :busy="busy" :error="betError" :now="now"
            @kind="onKind" @bet="onBet" @cancel="onCancel" @clear="pick = { kind: pick.kind, sel: [] }"
          />
          <p v-if="state?.me && state.me.tickets" class="me-stats">
            Tus carreras: {{ state.me.hits }} aciertos en {{ state.me.tickets }} boletos ·
            balance <strong :class="state.me.net >= 0 ? 'pos' : 'neg'">{{ state.me.net >= 0 ? "+" : "" }}{{ n(state.me.net) }}</strong>
            · {{ state.me.packs }} sobres ganados
          </p>
        </aside>
      </div>
    </section>

    <section v-else-if="state" class="px-4 md:px-[6vw] pt-14">
      <div class="max-w-[1240px] mx-auto empty">
        <h2>No hay carrera programada</h2>
        <p class="muted">El hipódromo está cerrado por ahora. {{ state.schedule }}.</p>
      </div>
    </section>
    <p v-else-if="est.error.value" class="px-4 md:px-[6vw] pt-14 text-center text-scarlet">{{ est.error.value }}</p>

    <!-- Resultado de la última carrera -->
    <section v-if="last" class="px-4 md:px-[6vw] pt-20">
      <div class="max-w-[1240px] mx-auto">
        <div class="sec-head">
          <h2>Resultado de la carrera {{ last.id }}</h2>
          <p class="muted">{{ last.dist_name }} de {{ last.meters }} m · {{ last.rain ? "con lluvia" : last.track_name.toLowerCase() }} · {{ when(last.close_at) }}</p>
        </div>
        <div class="result-grid">
          <ol class="podium">
            <li v-for="(id, i) in last.result?.order.slice(0, 3)" :key="id" :style="{ '--m': medal[i] }">
              <span class="pod-pos">{{ i + 1 }}º</span>
              <span class="pod-name">{{ horseName(last, id) }}<span v-if="last.shiny === id" class="shiny-tag">shiny</span></span>
              <span class="pod-time">{{ fmtTime(last.result!.times[id]) }}</span>
            </li>
          </ol>
          <dl class="payouts">
            <div><dt>Ganador</dt><dd>{{ last.payout?.win?.dividend ? `${last.payout.win.dividend.toLocaleString("es-CL")} por moneda${last.payout.shiny_won ? " ×2 shiny" : ""}` : poolText(last.payout?.win) }}</dd></div>
            <div><dt>Podio</dt><dd>{{ last.payout?.place?.hits ? `${last.payout.place.hits} boleto${last.payout.place.hits > 1 ? "s" : ""} cobr${last.payout.place.hits > 1 ? "aron" : "ó"}` : poolText(last.payout?.place) }}</dd></div>
            <div><dt>Exacta</dt><dd>{{ last.payout?.exacta?.dividend ? `${last.payout.exacta.dividend.toLocaleString("es-CL")} por moneda` : poolText(last.payout?.exacta) }}</dd></div>
            <div><dt>Repartido</dt><dd>{{ n(last.payout?.paid ?? 0) }} monedas y {{ last.payout?.packs ?? 0 }} sobre{{ last.payout?.packs === 1 ? "" : "s" }}</dd></div>
          </dl>
          <div v-if="last.payout?.winners?.length" class="winners">
            <p class="muted">Los que más ganaron</p>
            <p v-for="w in last.payout.winners.slice(0, 5)" :key="w.username" class="winner-row">
              <span>{{ w.username }}</span><strong>+{{ n(w.won - w.bet) }}</strong>
            </p>
          </div>
        </div>
        <p class="fair">
          Carrera verificable: la semilla <code>{{ last.seed?.slice(0, 16) }}…</code> da el hash <code>{{ last.seed_hash.slice(0, 16) }}…</code>,
          el mismo que se publicó al abrir las apuestas.
        </p>
      </div>
    </section>

    <!-- Historial y ranking -->
    <section class="px-4 md:px-[6vw] pt-20">
      <div class="max-w-[1240px] mx-auto side-grid">
        <div>
          <h2 class="h2">Últimas carreras</h2>
          <table v-if="history.length" class="tbl">
            <thead><tr><th>N.º</th><th>Ganador</th><th class="hide-sm">Segundo</th><th class="num">Pagó</th></tr></thead>
            <tbody>
              <tr v-for="h in history" :key="h.id">
                <td class="muted">{{ h.id }}</td>
                <td>{{ h.podium[0]?.name }}<span v-if="h.shiny === h.podium[0]?.id" class="shiny-tag">shiny</span></td>
                <td class="hide-sm muted">{{ h.podium[1]?.name }}</td>
                <td class="num">{{ h.win_dividend ? h.win_dividend.toLocaleString("es-CL") : "—" }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="muted mt-3">Todavía no corre ninguna carrera.</p>
        </div>
        <div>
          <h2 class="h2">Ranking de apostadores</h2>
          <p class="muted text-sm mt-1">Ganancia de los últimos 30 días.</p>
          <table v-if="ranking.length" class="tbl">
            <thead><tr><th>#</th><th>Jugador</th><th class="num">Balance</th><th class="num hide-sm">Mejor cuota</th></tr></thead>
            <tbody>
              <tr v-for="(r, i) in ranking" :key="r.username">
                <td class="muted">{{ i + 1 }}</td>
                <td>{{ r.username }}</td>
                <td class="num" :class="r.net >= 0 ? 'pos' : 'neg'">{{ r.net >= 0 ? "+" : "" }}{{ n(r.net) }}</td>
                <td class="num hide-sm">{{ r.best ? r.best.toLocaleString("es-CL") : "—" }}</td>
              </tr>
            </tbody>
          </table>
          <p v-else class="muted mt-3">Nadie ha cobrado todavía. El primer nombre puede ser el tuyo.</p>
        </div>
      </div>
    </section>

    <!-- Reglas -->
    <section id="como" class="px-4 md:px-[6vw] pt-20 pb-28 scroll-mt-24">
      <div class="max-w-[1240px] mx-auto rules">
        <h2 class="h2">Cómo se juega</h2>
        <div class="rules-grid">
          <div>
            <h3>El pozo</h3>
            <p>
              Como en la hípica: no hay cuotas fijas. Todo lo apostado a un tipo de apuesta va a su pozo, la casa se queda con el
              {{ Math.round((state?.rules.take ?? 0.1) * 100) }} % y el resto se reparte entre los que aciertan, en proporción a lo que apostaron.
              Si nadie acierta, el pozo se acumula para la próxima carrera. Quien acierta nunca cobra menos que lo que apostó más un 10 %.
            </p>
          </div>
          <div>
            <h3>Tus boletos</h3>
            <p>
              Uno de cada tipo por carrera: Ganador, Podio (entre los 3 primeros) y Exacta (el 1º y el 2º en orden).
              Apuestas de {{ state?.rules.min ?? 50 }} a {{ n(state?.rules.max ?? 5000) }} monedas. Puedes cambiarlo o cancelarlo hasta
              {{ state?.rules.lock_min ?? 30 }} minutos antes del cierre; después solo se puede subir.
            </p>
          </div>
          <div>
            <h3>La casa invita</h3>
            <p>
              Si aciertas, además de cobrar te llevas sobres de Base Set: 1 por Ganador (desde 100 monedas), 1 por Podio (desde 200)
              y 2 por Exacta (desde 100). Un batacazo que paga {{ state?.rules.longshot ?? 8 }} o más suma un sobre extra, y el shiny también.
              Hasta {{ state?.rules.pack_cap ?? 4 }} sobres por carrera.
            </p>
          </div>
          <div>
            <h3>Estrategia y suerte</h3>
            <p>
              Cada Rapidash tiene velocidad, aceleración, resistencia y temple, un estilo de carrera, una distancia y una pista favoritas y un rasgo.
              La lluvia apaga la crin de casi todos y hace tropezar más. El ánimo del día aparece 3 horas antes. Y en carrera pasa de todo:
              salidas en falso, tropezones, llamaradas y algún dormido en el cajón.
            </p>
          </div>
        </div>
        <p class="credits">
          Sprites de Rapidash: PMD Sprite Collab. Las monedas del hipódromo son del juego: no se compran ni se canjean por dinero.
        </p>
      </div>
    </section>

    <!-- Teléfono: el boleto queda abajo del programa -->
    <button v-if="race?.status === 'open' && pick.sel.length" class="to-slip" @click="goSlip">
      <span>{{ state?.kinds[pick.kind] }}: {{ pick.sel.map((id) => race?.field.find((h) => h.id === id)?.name).join(" y ") }}</span>
      <strong>Ir al boleto</strong>
    </button>

    <Transition name="toast">
      <p v-if="toast" class="toast" role="status">{{ toast }}</p>
    </Transition>
  </div>
</template>

<style scoped>
.title { font: 900 italic clamp(52px, 8vw, 112px)/0.86 "Barlow Condensed", sans-serif; letter-spacing: -0.01em; background: linear-gradient(180deg, #FFE3A6 10%, #FFB13B 55%, #FF5A36 100%); -webkit-background-clip: text; background-clip: text; color: transparent; padding-right: 0.08em; }
.title-row { display: flex; justify-content: space-between; align-items: flex-end; gap: 24px; }
.lede { max-width: 62ch; margin-top: 16px; font-size: 17px; line-height: 1.55; color: rgba(255, 255, 255, 0.78); }
.how-link { flex: none; color: #5FE3D2; text-decoration: underline; text-underline-offset: 4px; }
.race-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 26px; }
.race-tabs button { display: grid; padding: 10px 16px; border-radius: 14px; background: #1A1543; text-align: left; font: 800 19px/1 "Barlow Condensed", sans-serif; }
.race-tabs button span { margin-top: 4px; font: 400 13px/1 "DM Sans", sans-serif; color: rgba(255, 255, 255, 0.6); }
.race-tabs button.on { background: #FFB13B; color: #100D26; }
.race-tabs button.on span { color: rgba(16, 13, 38, 0.7); }

.tote { display: grid; grid-template-columns: 1.4fr 1fr 1fr 1fr; gap: 2px; margin-top: 28px; padding: 2px; border-radius: 18px; background: #2A2063; overflow: hidden; }
.tote-cell { display: grid; gap: 6px; padding: 16px 20px; background: #0E0B23; }
.tote-label { font-size: 13px; color: rgba(255, 255, 255, 0.55); }
.tote-big { font: 800 clamp(26px, 3.4vw, 44px)/1 "Barlow Condensed", sans-serif; color: #FFB13B; font-variant-numeric: tabular-nums; text-shadow: 0 0 18px rgba(255, 177, 59, 0.45); white-space: nowrap; }
.tote-main .tote-big { color: #FFD27A; }
.tote-weather { font-size: clamp(22px, 2.4vw, 32px); white-space: normal; }
.tote-small { font-size: 13px; color: rgba(255, 255, 255, 0.6); }
.shiny-banner { display: flex; align-items: center; gap: 12px; margin-top: 14px; padding: 12px 16px; border-radius: 14px; background: linear-gradient(90deg, rgba(120, 180, 255, 0.18), rgba(120, 180, 255, 0.04)); color: #CFE6FF; }
.shiny-banner strong { color: #fff; }
.spark { width: 14px; height: 14px; flex: none; background: #CFE6FF; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); }

.track-ph { height: 420px; border-radius: 22px; background: #151033; }
.under-track { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: 12px; }
.ghost { padding: 9px 18px; border-radius: 999px; background: rgba(255, 255, 255, 0.08); font: 700 16px/1 "Barlow Condensed", sans-serif; }
.ghost:hover { background: rgba(255, 255, 255, 0.15); }
.ghost:focus-visible { outline: 2px solid #5FE3D2; outline-offset: 2px; }

.main-grid { display: grid; grid-template-columns: minmax(0, 1fr) 360px; gap: 36px; align-items: start; }
.slip-col { position: sticky; top: 96px; }
.sec-head { margin-bottom: 18px; }
.sec-head h2, .h2, .empty h2 { font: 900 italic clamp(34px, 4vw, 52px)/0.95 "Barlow Condensed", sans-serif; }
.sec-head p { margin-top: 8px; max-width: 70ch; }
.muted { color: rgba(255, 255, 255, 0.6); }
.tip { margin-bottom: 18px; padding: 14px 18px; border-left: 3px solid #FFB13B; background: rgba(255, 177, 59, 0.06); border-radius: 0 12px 12px 0; }
.tip p { font: 700 italic 21px/1.25 "Barlow Condensed", sans-serif; }
.tip footer { margin-top: 6px; font-size: 13px; color: rgba(255, 255, 255, 0.55); }
.me-stats { margin-top: 14px; font-size: 13.5px; color: rgba(255, 255, 255, 0.65); line-height: 1.5; }
.pos { color: #5FE3D2; }
.neg { color: #FF7A8E; }

.result-grid { display: grid; grid-template-columns: 1.2fr 1fr 0.8fr; gap: 28px; align-items: start; }
.podium { display: grid; gap: 8px; }
.podium li { display: grid; grid-template-columns: 52px 1fr auto; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 14px; background: #1A1543; box-shadow: inset 4px 0 0 var(--m); }
.pod-pos { font: 900 italic 30px/1 "Barlow Condensed", sans-serif; color: var(--m); }
.pod-name { font: 800 22px/1.05 "Barlow Condensed", sans-serif; }
.pod-time { font-variant-numeric: tabular-nums; color: rgba(255, 255, 255, 0.6); }
.payouts { display: grid; gap: 10px; }
.payouts div { display: grid; grid-template-columns: 90px 1fr; gap: 10px; }
.payouts dt { color: rgba(255, 255, 255, 0.55); }
.winners { display: grid; gap: 6px; }
.winner-row { display: flex; justify-content: space-between; gap: 10px; }
.winner-row strong { color: #5FE3D2; font-variant-numeric: tabular-nums; }
.shiny-tag { margin-left: 8px; font: 600 12px/1 "DM Sans", sans-serif; color: #9FD4FF; }
.fair { margin-top: 18px; font-size: 13px; color: rgba(255, 255, 255, 0.5); }
.fair code { font-size: 12px; color: rgba(255, 255, 255, 0.75); }

.side-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 48px; }
.tbl { width: 100%; margin-top: 14px; border-collapse: collapse; font-size: 15px; }
.tbl th { padding: 8px 10px; text-align: left; font-weight: 500; font-size: 13px; color: rgba(255, 255, 255, 0.5); border-bottom: 1px solid rgba(255, 255, 255, 0.1); }
.tbl td { padding: 10px; border-bottom: 1px solid rgba(255, 255, 255, 0.06); }
.tbl .num { text-align: right; font-variant-numeric: tabular-nums; }

.rules-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 28px 48px; margin-top: 22px; }
.rules h3 { font: 800 24px/1 "Barlow Condensed", sans-serif; color: #FFB13B; }
.rules p { margin-top: 8px; line-height: 1.6; color: rgba(255, 255, 255, 0.78); max-width: 62ch; }
.credits { margin-top: 36px; font-size: 13px; color: rgba(255, 255, 255, 0.45) !important; }
.empty { padding: 40px 0; }

.toast { position: fixed; left: 50%; bottom: 28px; transform: translateX(-50%); z-index: 60; padding: 12px 20px; border-radius: 999px; background: #FFB13B; color: #100D26; font-weight: 600; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4); }
.toast-enter-active, .toast-leave-active { transition: opacity 0.2s, transform 0.2s; }
.toast-enter-from, .toast-leave-to { opacity: 0; transform: translate(-50%, 10px); }

.to-slip { display: none; }
@media (max-width: 1000px) {
  .to-slip { position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 50; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 12px 18px; border-radius: 999px; background: #EFE3C4; color: #231A12; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.5); font-size: 14px; text-align: left; }
  .to-slip span { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .to-slip strong { flex: none; font: 900 18px/1 "Barlow Condensed", sans-serif; color: #C2361C; }
  .slip-col { scroll-margin-top: 90px; }
  .main-grid { grid-template-columns: 1fr; }
  .slip-col { position: static; }
  .result-grid { grid-template-columns: 1fr; }
  .tote { grid-template-columns: 1fr 1fr; }
}
@media (max-width: 720px) {
  .title-row { flex-direction: column; align-items: flex-start; }
  .side-grid, .rules-grid { grid-template-columns: 1fr; }
  .hide-sm { display: none; }
  .tote-cell { padding: 12px 14px; }
}
</style>
