<script setup lang="ts">
import { parseDate, type ChatMsg } from "~/composables/useBuscapelea";

const emit = defineEmits<{ (e: "dm", id: string): void }>();
const bp = useBuscapelea();
const meName = computed(() => (bp.account.player.value?.username || "").toLowerCase());
const meId = computed(() => bp.account.player.value?.id);

const list = ref<HTMLElement | null>(null);
const text = ref("");
const replyTo = ref<ChatMsg | null>(null);
const showStickers = ref(false);
const stickers = ref<string[]>([]);
const stick = ref(true); // pegado al final

onMounted(async () => {
  bp.setChatVisible(true);
  scrollEnd(false);
  try {
    stickers.value = await $fetch<string[]>("/buscapelea/stickers/list.json");
  } catch {}
});
onBeforeUnmount(() => bp.setChatVisible(false));

function onScroll() {
  const el = list.value;
  if (!el) return;
  stick.value = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
}
async function scrollEnd(smooth = true) {
  await nextTick();
  const el = list.value;
  if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? "smooth" : "auto" });
}
watch(
  () => bp.chat.value.length,
  () => stick.value && scrollEnd(),
);

function send(content?: string) {
  const c = content ?? text.value;
  if (bp.sendChat(c, replyTo.value?.id)) {
    if (content === undefined) text.value = "";
    replyTo.value = null;
    showStickers.value = false;
    stick.value = true;
  }
}

// ── Contenido: stickers [sticker:id] y menciones @nombre ────
type Part = { t: "text" | "sticker" | "mention"; v: string };
const STICKER_RE = /\[sticker:([a-z0-9_]{1,32})\]/g;
function parts(content: string): Part[] {
  const out: Part[] = [];
  let last = 0;
  for (const m of content.matchAll(STICKER_RE)) {
    if (m.index! > last) out.push(...textParts(content.slice(last, m.index)));
    out.push({ t: "sticker", v: m[1] });
    last = m.index! + m[0].length;
  }
  if (last < content.length) out.push(...textParts(content.slice(last)));
  return out;
}
function textParts(s: string): Part[] {
  return s.split(/(@\w+)/g).filter(Boolean).map((v) => ({ t: v.startsWith("@") ? "mention" : "text", v }));
}
const onlySticker = (c: string) => /^\[sticker:[a-z0-9_]{1,32}\]$/.test(c.trim());
const mentionsMe = (c: string) => !!meName.value && c.toLowerCase().includes("@" + meName.value);

// Mensajes seguidos del mismo jugador (en < 3 min) se agrupan
function grouped(i: number) {
  const a = bp.chat.value[i - 1], b = bp.chat.value[i];
  if (!a || !b || a.system || b.system || a.user_id !== b.user_id) return false;
  return parseDate(b.created_at).getTime() - parseDate(a.created_at).getTime() < 3 * 60 * 1000;
}
const time = (s: string) => parseDate(s).toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const ROLE_COLOR: Record<number, string> = { 5: "#FF4F6D", 4: "#FF8A3D", 3: "#5FE3D2", 2: "#FFD43B" };
const ROLE_TAG: Record<number, string> = { 5: "ADMIN", 4: "ADMIN", 3: "MOD", 2: "VIP" };

const tagUser = (name: string) => {
  text.value = `${text.value}${text.value && !text.value.endsWith(" ") ? " " : ""}@${name} `;
};
</script>

<template>
  <div class="relative flex min-h-0 flex-1 flex-col">
    <div ref="list" class="bp-scroll flex-1 overflow-y-auto px-3 pb-3 pt-2" @scroll.passive="onScroll">
      <p v-if="!bp.chat.value.length" class="bp-empty mt-10">{{ bp.connected.value ? "Nadie ha escrito todavía." : "Conectando al chat…" }}</p>
      <template v-for="(m, i) in bp.chat.value" :key="m.id">
        <div v-if="m.system" class="bp-announce">
          <strong>{{ m.username }}</strong> {{ m.content }}
        </div>
        <div v-else class="bp-msg group" :class="{ grouped: grouped(i), mine: m.user_id === meId, ping: mentionsMe(m.content) }">
          <button v-if="!grouped(i)" class="mt-0.5 flex-none self-start" :aria-label="`Mensaje a ${m.username}`" @click="m.user_id !== meId && emit('dm', m.user_id)">
            <BpAvatar :id="m.avatar_id" :size="38" />
          </button>
          <span v-else class="w-[38px] flex-none" />
          <div class="min-w-0 flex-1">
            <div v-if="!grouped(i)" class="flex items-baseline gap-2">
              <button class="truncate font-display text-[1.05rem] font-bold leading-tight" :style="{ color: ROLE_COLOR[m.role] || '#fff' }" @click="tagUser(m.username)">
                {{ m.username }}
              </button>
              <span v-if="ROLE_TAG[m.role]" class="bp-role" :style="{ background: ROLE_COLOR[m.role] }">{{ ROLE_TAG[m.role] }}</span>
              <img v-if="m.via === 'bp'" src="/buscapelea/icons/emblem-48.png" alt="Desde Buscapelea" title="Desde Buscapelea" width="18" height="18" class="h-[18px] w-[18px] flex-none self-center" />
              <span class="font-mono text-[0.7rem] text-white/40">{{ time(m.created_at) }}</span>
            </div>
            <div v-if="m.reply" class="bp-quote">
              ↳ <strong>{{ m.reply.username }}</strong>: {{ m.reply.deleted ? "(mensaje borrado)" : m.reply.content }}
            </div>
            <div class="bp-text" :class="{ 'is-sticker': onlySticker(m.content) }">
              <template v-for="(p, k) in parts(m.content)" :key="k">
                <img v-if="p.t === 'sticker'" :src="`/buscapelea/stickers/${p.v}.webp`" :alt="p.v" class="bp-sticker" loading="lazy" />
                <span v-else-if="p.t === 'mention'" class="bp-mention" :class="{ me: p.v.slice(1).toLowerCase() === meName }">{{ p.v }}</span>
                <span v-else>{{ p.v }}</span>
              </template>
            </div>
          </div>
          <button class="bp-reply-btn" aria-label="Responder" @click="replyTo = m"><BpIcon name="reply" :size="16" /></button>
        </div>
      </template>
    </div>

    <button v-if="!stick" class="bp-jump" @click="stick = true; scrollEnd()">↓ Nuevos mensajes</button>

    <div class="bp-composer">
      <p v-if="bp.typing.value" class="px-1 pb-1 text-xs italic text-white/50">{{ bp.typing.value }} está escribiendo…</p>
      <div v-if="replyTo" class="mb-2 flex items-center gap-2 rounded-xl bg-white/5 px-3 py-2 text-sm">
        <BpIcon name="reply" :size="16" />
        <span class="min-w-0 flex-1 truncate">Respondiendo a <strong>{{ replyTo.username }}</strong>: {{ replyTo.content }}</span>
        <button aria-label="Quitar respuesta" @click="replyTo = null"><BpIcon name="x" :size="16" /></button>
      </div>
      <div v-if="showStickers" class="bp-sticker-grid">
        <button v-for="s in stickers" :key="s" type="button" @click="send(`[sticker:${s}]`)">
          <img :src="`/buscapelea/stickers/${s}.webp`" :alt="s" loading="lazy" />
        </button>
      </div>
      <form class="flex items-end gap-2" @submit.prevent="send()">
        <button type="button" class="bp-icon-btn" :class="{ 'text-[#FFD43B]': showStickers }" aria-label="Stickers" @click="showStickers = !showStickers">
          <BpIcon name="smile" />
        </button>
        <input v-model="text" maxlength="300" class="bp-input flex-1" placeholder="Escribe al chat global…" enterkeyhint="send" @input="bp.sendTyping()" />
        <button class="bp-icon-btn bp-send" :disabled="!text.trim()" aria-label="Enviar"><BpIcon name="send" /></button>
      </form>
    </div>
  </div>
</template>
