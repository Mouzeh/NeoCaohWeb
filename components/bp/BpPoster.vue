<script setup lang="ts">
// Cartel de la pelea: tú en la esquina azul, tu rival en la roja.
import { avatarUrl, clockText, rivalOf, type FightPost } from "~/composables/useBuscapelea";
const props = defineProps<{ post: FightPost; enter?: boolean }>();
const bp = useBuscapelea();
const me = computed(() => bp.account.player.value);
const rival = computed(() => rivalOf(props.post, me.value?.id));

const now = ref(Date.now() / 1000);
let t: ReturnType<typeof setInterval> | null = null;
onMounted(() => (t = setInterval(() => (now.value = Date.now() / 1000), 1000)));
onBeforeUnmount(() => t && clearInterval(t));

const left = computed(() => (props.post.play_at ? Math.round(props.post.play_at - now.value) : 0));
const pad = (n: number) => String(n).padStart(2, "0");
const count = computed(() => {
  const s = left.value;
  if (s <= 0) return "";
  return s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
});
const fallback = (e: Event) => {
  const i = e.target as HTMLImageElement;
  if (!i.dataset.f) {
    i.dataset.f = "1";
    i.src = avatarUrl("");
  }
};
</script>

<template>
  <div class="bp-poster" :class="{ enter }">
    <div class="side blue">
      <img :src="avatarUrl(me?.avatar_id)" alt="" width="96" height="96" @error="fallback" />
      <p>{{ me?.username }}</p>
    </div>
    <div class="side red">
      <img :src="avatarUrl(rival.avatar)" alt="" width="96" height="96" @error="fallback" />
      <p>{{ rival.name }}</p>
    </div>
    <span class="vs" aria-label="contra">VS</span>
    <div class="bill">
      <span>{{ post.format_name }}</span>
      <span v-if="count" class="tabular-nums">{{ clockText(post.play_at!) }}, faltan {{ count }}</span>
      <span v-else>Ahora</span>
    </div>
  </div>
</template>
