<script setup lang="ts">
import type { Person, Ranked } from "~/composables/useBuscapelea";
const bp = useBuscapelea();
const me = computed(() => bp.account.player.value?.id);
const view = ref<"online" | "rank">("online");
const q = ref("");
const found = ref<Person[] | null>(null);
const rank = ref<Ranked[] | null>(null);

let timer: ReturnType<typeof setInterval> | null = null;
onMounted(() => {
  bp.refreshPeople();
  timer = setInterval(() => document.visibilityState === "visible" && bp.refreshPeople(), 30000);
});
onBeforeUnmount(() => timer && clearInterval(timer));

let wait: ReturnType<typeof setTimeout> | null = null;
watch(q, (v) => {
  if (wait) clearTimeout(wait);
  if (v.trim().length < 2) return void (found.value = null);
  wait = setTimeout(async () => {
    try {
      const r = await bp.find(v.trim());
      if (q.value === v) found.value = r;
    } catch (e: any) {
      bp.notify(e.message, true);
    }
  }, 300);
});
watch(view, async (v) => {
  if (v !== "rank") return;
  try {
    rank.value = await bp.ranking();
  } catch (e: any) {
    rank.value ??= [];
    bp.notify(e.message, true);
  }
});
const STATUS: Record<string, string> = { away: "Ausente", bathroom: "En el baño", busy: "Ocupado", playing: "Jugando" };
const online = computed(() =>
  bp.people.value.filter((u) => u.user_id !== me.value).map((u) => ({
    id: u.user_id, username: u.username, avatar_id: u.avatar_id,
    hint: u.via === "bp" ? "En Buscapelea" : [STATUS[u.status || ""] || "En el juego", u.status_msg].filter(Boolean).join(": "),
    free: u.via !== "bp" && !u.status,
  })).sort((a, b) => Number(b.free) - Number(a.free) || a.username.localeCompare(b.username)),
);
const challenge = (p: Person) => (bp.newFight.value = { target: { id: p.id, username: p.username, avatar_id: p.avatar_id } });
</script>

<template>
  <div class="px-4 pb-6 pt-4">
    <label class="relative block">
      <BpIcon name="search" :size="20" class="absolute left-4 top-1/2 -translate-y-1/2 text-white/50" />
      <input v-model="q" class="bp-input !pl-12" placeholder="Buscar jugador por nombre" aria-label="Buscar jugador" autocomplete="off" />
    </label>

    <template v-if="found">
      <p v-if="!found.length" class="bp-empty mt-4">No hay ningún jugador llamado «{{ q.trim() }}».</p>
      <ul class="bp-rows mt-3">
        <li v-for="p in found" :key="p.id">
          <button class="who" @click="bp.playerOpen.value = p.id"><BpAvatar :id="p.avatar_id" :size="44" /><strong>{{ p.username }}</strong></button>
          <button class="bp-btn bp-btn-red" @click="challenge(p)">Retar</button>
        </li>
      </ul>
    </template>

    <template v-else>
      <div class="bp-switcher mt-4" role="tablist">
        <button role="tab" :aria-selected="view === 'online'" :class="{ on: view === 'online' }" @click="view = 'online'">Conectados ({{ online.length }})</button>
        <button role="tab" :aria-selected="view === 'rank'" :class="{ on: view === 'rank' }" @click="view = 'rank'">Los más bravos</button>
      </div>

      <template v-if="view === 'online'">
        <p v-if="!online.length" class="bp-empty mt-4">No hay nadie más conectado. Publica una búsqueda y les llega un aviso al teléfono.</p>
        <ul class="bp-rows mt-3">
          <li v-for="p in online" :key="p.id">
            <button class="who" @click="bp.playerOpen.value = p.id">
              <BpAvatar :id="p.avatar_id" :size="44" :ring="p.free ? 'var(--bp-green)' : ''" />
              <span class="min-w-0"><strong>{{ p.username }}</strong><small>{{ p.hint }}</small></span>
            </button>
            <button class="bp-btn bp-btn-red" @click="challenge(p)">Retar</button>
          </li>
        </ul>
      </template>

      <template v-else>
        <p class="mt-4 text-sm text-white/65">Victorias en peleas de Buscapelea, últimos 7 días. Cuentan hasta 3 contra el mismo rival.</p>
        <p v-if="rank && !rank.length" class="bp-empty mt-4">Todavía no hay peleas esta semana. La primera victoria se queda con el número 1.</p>
        <ol class="bp-rows mt-3">
          <li v-for="(p, i) in rank || []" :key="p.id" :class="{ me: p.id === me }">
            <span class="pos" :class="`p${i + 1}`">{{ i + 1 }}</span>
            <button class="who" @click="bp.playerOpen.value = p.id">
              <BpAvatar :id="p.avatar_id" :size="44" />
              <span class="min-w-0"><strong>{{ p.username }}</strong><small>{{ p.fights }} {{ p.fights === 1 ? "pelea" : "peleas" }}</small></span>
            </button>
            <span class="wins">{{ p.wins }} <small>{{ p.wins === 1 ? "victoria" : "victorias" }}</small></span>
          </li>
        </ol>
      </template>
    </template>
  </div>
</template>
