<script setup lang="ts">
import { avatarUrl } from "~/composables/useBuscapelea";
const props = withDefaults(defineProps<{ id?: string; size?: number; ring?: string }>(), { size: 40, ring: "" });
const failed = ref(false);
const src = computed(() => (failed.value ? avatarUrl("") : avatarUrl(props.id)));
watch(() => props.id, () => (failed.value = false));
</script>

<template>
  <img :src="src" :width="size" :height="size" alt="" loading="lazy" decoding="async"
       class="bp-avatar" :style="{ width: size + 'px', height: size + 'px', boxShadow: ring ? `0 0 0 2px ${ring}` : undefined }"
       @error="failed = true" />
</template>

<style scoped>
.bp-avatar { border-radius: 9999px; object-fit: cover; background: #241c5c; flex: none; }
</style>
