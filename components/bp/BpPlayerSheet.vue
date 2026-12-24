<script setup lang="ts">
import type { PlayerCard } from "~/composables/useBuscapelea";
const emit = defineEmits<{ (e: "dm", id: string): void }>();
const bp = useBuscapelea();
const p = ref<PlayerCard | null>(null);
const working = ref(false);
const close = () => (bp.playerOpen.value = null);
useBackClose(() => !!bp.playerOpen.value, close);

watch(bp.playerOpen, async (id) => {
  p.value = null;
  if (!id) return;
  try {
    const r = await bp.playerCard(id);
    if (bp.playerOpen.value === id) p.value = r;
  } catch (e: any) {
    bp.notify(e.message, true);
    close();
  }
});
const mine = computed(() => p.value?.id === bp.account.player.value?.id);
const pct = computed(() => (p.value?.games.total ? Math.round((p.value.games.wins / p.value.games.total) * 100) : 0));
const where = computed(() => (p.value?.in_game ? "Está en el juego" : p.value?.in_app ? "Conectado en Buscapelea" : "Desconectado"));
const share = computed(() => {
  const h = p.value?.h2h;
  return h && h.mine + h.theirs ? (h.mine / (h.mine + h.theirs)) * 100 : 50;
});
async function toggleFollow() {
  if (!p.value) return;
  working.value = true;
  try {
    p.value.following = (await bp.follow(p.value.id, !p.value.following)).following;
    bp.notify(p.value.following ? `Te avisaremos cuando ${p.value.username} busque pelea` : `Dejaste de seguir a ${p.value.username}`);
  } catch (e: any) {
    bp.notify(e.message, true);
  } finally {
    working.value = false;
  }
}
const challenge = () => p.value && (bp.newFight.value = { target: { id: p.value.id, username: p.value.username, avatar_id: p.value.avatar_id } });
function message() {
  const id = p.value!.id;
  close();
  emit("dm", id);
}
</script>

<template>
  <Transition name="bp-sheet">
    <div v-if="bp.playerOpen.value" class="bp-veil" @click.self="close">
      <div class="bp-sheet" role="dialog" aria-modal="true" aria-label="Ficha del jugador">
        <div v-if="!p" class="flex h-56 items-center justify-center" role="status" aria-label="Cargando"><span class="bp-radar" /></div>
        <template v-else>
          <div class="flex items-center gap-4">
            <BpAvatar :id="p.avatar_id" :size="84" :ring="p.in_game ? 'var(--bp-green)' : 'rgba(255,255,255,.25)'" />
            <div class="min-w-0 flex-1">
              <h3 class="bp-title truncate">{{ p.username }}</h3>
              <p class="mt-1 text-sm" :class="p.in_game || p.in_app ? 'text-[color:var(--bp-green)]' : 'text-white/60'">{{ where }}</p>
              <p v-if="p.ranked?.games" class="text-sm text-white/70">{{ p.ranked.points }} puntos de Ranking</p>
            </div>
            <button class="bp-icon-btn self-start" aria-label="Cerrar" @click="close"><BpIcon name="x" /></button>
          </div>

          <dl class="bp-stats">
            <div><dd>{{ p.games.total }}</dd><dt>partidas</dt></div>
            <div><dd>{{ pct }} %</dd><dt>ganadas</dt></div>
            <div><dd>{{ p.bp.fights }}</dd><dt>peleas pactadas</dt></div>
          </dl>

          <div v-if="!mine" class="mt-5">
            <p class="bp-label">Entre ustedes</p>
            <template v-if="p.h2h.total">
              <div class="bp-h2h" :style="{ '--mine': share + '%' }"><span>{{ p.h2h.mine }}</span><span>{{ p.h2h.theirs }}</span></div>
              <p class="mt-1.5 flex justify-between text-sm text-white/65"><span>Tus victorias</span><span>Las de {{ p.username }}</span></p>
            </template>
            <p v-else class="text-white/70">Todavía no se han enfrentado.</p>
          </div>

          <template v-if="!mine">
            <p v-if="p.blocked" class="mt-6 text-center text-white/70">Uno de los dos bloqueó al otro: no pueden pelear ni escribirse.</p>
            <template v-else>
              <button class="bp-btn bp-btn-yellow mt-6 w-full !py-4 !text-xl" :disabled="p.pact" @click="challenge">
                {{ p.pact ? "Ya tienen una pelea pactada" : "Retar" }}
              </button>
              <div class="mt-2.5 grid grid-cols-2 gap-2">
                <button class="bp-btn bp-btn-ghost" @click="message">Escribir</button>
                <button class="bp-btn bp-btn-ghost" :disabled="working" :aria-pressed="p.following" @click="toggleFollow">{{ p.following ? "Siguiendo" : "Seguir" }}</button>
              </div>
            </template>
          </template>
        </template>
      </div>
    </div>
  </Transition>
</template>
