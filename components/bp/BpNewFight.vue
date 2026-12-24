<script setup lang="ts">
// Hoja para publicar una búsqueda o retar a un jugador (bp.newFight.value.target)
const bp = useBuscapelea();
const open = computed(() => !!bp.newFight.value);
const target = computed(() => bp.newFight.value?.target);
const close = () => (bp.newFight.value = null);
useBackClose(() => open.value, close);

const format = ref("base_neo");
const when = ref<"now" | "30" | "60" | "at">("now");
const time = ref("");
const note = ref("");
const sending = ref(false);
const NOTES = ["Tranqui, por diversión", "Vengo a probar mazo", "Al mejor de 3", "Soy nuevo, con paciencia", "Sin piedad"];
const WHENS = [
  { id: "now", label: "Ahora" },
  { id: "30", label: "En 30 min" },
  { id: "60", label: "En 1 hora" },
  { id: "at", label: "Otra hora" },
] as const;

watch(open, (v) => {
  if (!v) return;
  let saved = "base_neo";
  try {
    saved = localStorage.getItem("bp_format") || saved;
  } catch {}
  format.value = bp.newFight.value?.format || saved;
  when.value = "now";
  note.value = "";
  const d = new Date(Date.now() + 2 * 3600e3);
  time.value = `${String(d.getHours()).padStart(2, "0")}:00`;
});

// Próxima vez que el reloj marque esa hora (hoy o mañana)
function nextAt(t: string) {
  const [h, m] = t.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() < Date.now() - 60000) d.setDate(d.getDate() + 1);
  return Math.floor(d.getTime() / 1000);
}
async function submit() {
  sending.value = true;
  try {
    const at = when.value === "now" ? null : when.value === "at" ? (time.value ? nextAt(time.value) : null) : Math.floor(Date.now() / 1000) + Number(when.value) * 60;
    const name = target.value?.username;
    await bp.createPost(format.value, at, note.value, target.value?.id);
    try {
      localStorage.setItem("bp_format", format.value);
    } catch {}
    close();
    bp.playerOpen.value = null;
    bp.notify(name ? `Reto enviado a ${name}` : "Búsqueda publicada. Te avisamos cuando alguien acepte.");
    await bp.loadBoard();
  } catch (e: any) {
    bp.notify(e.message, true);
  } finally {
    sending.value = false;
  }
}
</script>

<template>
  <Transition name="bp-sheet">
    <div v-if="open" class="bp-veil" @click.self="close">
      <form class="bp-sheet" role="dialog" aria-modal="true" :aria-label="target ? `Retar a ${target.username}` : 'Buscar pelea'" @submit.prevent="submit">
        <div class="mb-5 flex items-center gap-3">
          <BpAvatar v-if="target" :id="target.avatar_id" :size="48" ring="var(--bp-red)" />
          <h3 class="bp-title flex-1">{{ target ? `Retar a ${target.username}` : "Buscar pelea" }}</h3>
          <button type="button" class="bp-icon-btn" aria-label="Cerrar" @click="close"><BpIcon name="x" /></button>
        </div>

        <p class="bp-label">Formato</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="f in bp.board.value.formats" :key="f.id" type="button" class="bp-pill" :class="{ on: format === f.id }" :aria-pressed="format === f.id" @click="format = f.id">{{ f.name }}</button>
        </div>

        <p class="bp-label mt-5">Cuándo</p>
        <div class="grid grid-cols-4 gap-1.5">
          <button v-for="w in WHENS" :key="w.id" type="button" class="bp-pill !px-1 !py-3" :class="{ on: when === w.id }" :aria-pressed="when === w.id" @click="when = w.id">{{ w.label }}</button>
        </div>
        <input v-if="when === 'at'" v-model="time" type="time" class="bp-input mt-2" required aria-label="Hora de la pelea" />

        <label class="bp-label mt-5 block" for="bp-note">Mensaje (opcional)</label>
        <input id="bp-note" v-model="note" maxlength="120" class="bp-input" placeholder="Cuenta cómo quieres jugar" />
        <div class="bp-hscroll mt-2">
          <button v-for="n in NOTES" :key="n" type="button" class="bp-pill flex-none !text-[0.82rem]" @click="note = n">{{ n }}</button>
        </div>

        <button class="bp-btn bp-btn-yellow mt-6 w-full !py-4 !text-xl" :disabled="sending">
          {{ sending ? "Enviando…" : target ? "Enviar reto" : "Publicar búsqueda" }}
        </button>
        <p class="mt-3 text-center text-sm text-white/60">
          {{ target ? `Sólo ${target.username} verá este reto.` : "Les llega un aviso a los demás." }} Vence en 30 min{{ when === "now" ? "" : " después de la hora" }}.
        </p>
      </form>
    </div>
  </Transition>
</template>
