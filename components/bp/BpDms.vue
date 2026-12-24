<script setup lang="ts">
import { parseDate, type DmMsg } from "~/composables/useBuscapelea";

const props = defineProps<{ openId?: string | null }>();
const emit = defineEmits<{ (e: "close-thread"): void; (e: "open-thread", id: string): void }>();
const bp = useBuscapelea();
const meId = computed(() => bp.account.player.value?.id);

const convos = ref<any[]>([]);
const loading = ref(true);
const other = ref<{ id: string; username: string; avatar_id: string } | null>(null);
const msgs = ref<DmMsg[]>([]);
const text = ref("");
const list = ref<HTMLElement | null>(null);

async function loadList() {
  try {
    convos.value = (await bp.dmList()).conversations;
    bp.unreadDm.value = convos.value.reduce((n, c) => n + (c.unread || 0), 0);
  } catch (e: any) {
    bp.notify(e.message, true);
  } finally {
    loading.value = false;
  }
}
async function open(id: string) {
  try {
    const r = await bp.dmThread(id);
    other.value = r.user;
    msgs.value = r.messages;
    emit("open-thread", r.user.id);
    await scrollEnd();
    loadList();
  } catch (e: any) {
    bp.notify(e.message, true);
  }
}
function back() {
  other.value = null;
  emit("close-thread");
  loadList();
}
async function scrollEnd() {
  await nextTick();
  if (list.value) list.value.scrollTop = list.value.scrollHeight;
}
async function send() {
  const t = text.value.trim();
  if (!t || !other.value) return;
  text.value = "";
  try {
    await bp.dmSend(other.value.id, t);
  } catch (e: any) {
    text.value = t;
    bp.notify(e.message, true);
  }
}

let off: (() => void) | null = null;
onMounted(() => {
  loadList();
  off = bp.onDm((m) => {
    if (other.value && (m.from_id === other.value.id || m.to_id === other.value.id)) {
      if (!msgs.value.some((x) => x.id === m.id)) msgs.value.push(m);
      scrollEnd();
      if (m.from_id === other.value.id) bp.dmThread(other.value.id).catch(() => {}); // marca leído
    } else loadList();
  });
});
onBeforeUnmount(() => off?.());
watch(
  () => props.openId,
  (id) => {
    if (id && other.value?.id !== id) open(id);
    else if (!id && other.value) back();
  },
  { immediate: true },
);

const time = (s: string) => {
  const d = parseDate(s);
  const today = d.toDateString() === new Date().toDateString();
  return today
    ? d.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    : d.toLocaleDateString("es-CL", { day: "numeric", month: "short" });
};
</script>

<template>
  <!-- Conversación -->
  <div v-if="other" class="flex min-h-0 flex-1 flex-col">
    <div class="flex items-center gap-3 border-b border-white/10 px-3 py-2">
      <button class="bp-icon-btn" aria-label="Volver" @click="back"><BpIcon name="back" /></button>
      <button class="flex min-w-0 flex-1 items-center gap-3 text-left" @click="bp.playerOpen.value = other.id">
        <BpAvatar :id="other.avatar_id" :size="40" />
        <span class="truncate font-display text-[1.35rem] font-extrabold">{{ other.username }}</span>
      </button>
      <button class="bp-btn bp-btn-red" @click="bp.newFight.value = { target: other }">Retar</button>
    </div>
    <div ref="list" class="bp-scroll flex-1 space-y-2 overflow-y-auto px-3 py-3">
      <p v-if="!msgs.length" class="bp-empty mt-8">Escríbele para coordinar la pelea.</p>
      <div v-for="m in msgs" :key="m.id" class="flex" :class="m.from_id === meId ? 'justify-end' : 'justify-start'">
        <div class="bp-bubble" :class="m.from_id === meId ? 'mine' : ''">
          <p class="whitespace-pre-wrap break-words">{{ m.text }}</p>
          <p class="mt-1 text-right font-mono text-[0.65rem] opacity-60">{{ time(m.created_at) }}</p>
        </div>
      </div>
    </div>
    <form class="bp-composer flex items-end gap-2" @submit.prevent="send">
      <input v-model="text" maxlength="300" class="bp-input flex-1" :placeholder="`Mensaje a ${other.username}…`" enterkeyhint="send" />
      <button class="bp-icon-btn bp-send" :disabled="!text.trim()" aria-label="Enviar"><BpIcon name="send" /></button>
    </form>
  </div>

  <!-- Lista -->
  <div v-else class="space-y-2 px-4 pb-28 pt-4">
    <h2 class="bp-h2 mb-3">Mensajes</h2>
    <p v-if="loading" class="bp-empty">Cargando…</p>
    <p v-else-if="!convos.length" class="bp-empty">
      Sin mensajes todavía. Toca el avatar de cualquier jugador y elige «Escribir».
    </p>
    <button v-for="c in convos" :key="c.id" class="bp-convo" @click="open(c.id)">
      <BpAvatar :id="c.avatar_id" :size="46" />
      <span class="min-w-0 flex-1 text-left">
        <span class="flex items-baseline justify-between gap-2">
          <span class="truncate font-display text-lg font-bold">{{ c.username }}</span>
          <span class="flex-none font-mono text-[0.7rem] text-white/40">{{ c.last_at ? time(c.last_at) : "" }}</span>
        </span>
        <span class="block truncate text-sm" :class="c.unread ? 'font-semibold text-white' : 'text-white/60'">
          {{ c.last_mine ? "Tú: " : "" }}{{ c.last_text }}
        </span>
      </span>
      <span v-if="c.unread" class="bp-badge static">{{ c.unread }}</span>
    </button>
  </div>
</template>
