<script setup lang="ts">
import { topicColor, topicLabel, type Lang } from "~/data/topics";

// Etiqueta de tema, con el color de cada uno
const props = defineProps<{ topic?: string; label?: string; lang: Lang }>();
const text = computed(() => (props.topic ? topicLabel(props.topic, props.lang) : props.label || topicLabel("neotcg", props.lang)));
</script>

<template>
  <span class="tag" :style="{ '--c': topicColor(topic) }">{{ text }}</span>
</template>

<style scoped>
.tag {
  display: inline-flex;
  align-items: center;
  height: 1.9rem;
  padding: 0 0.85rem;
  border-radius: 999px;
  font-family: "Barlow Condensed", sans-serif;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  color: var(--c);
  background: color-mix(in srgb, var(--c) 16%, transparent);
}
</style>
