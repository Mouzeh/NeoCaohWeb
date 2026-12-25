<script setup lang="ts">
import type { Lang } from "~/data/topics";

// Tráiler oficial incrustado. YouTube no se carga (ni deja cookies) hasta que se toca el botón.
const props = defineProps<{ id: string; title: string; lang: Lang }>();
const open = ref(false);
const label = props.lang === "en" ? "Watch the official trailer" : "Ver el tráiler oficial";
const src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(props.id)}?autoplay=1&rel=0`;
</script>

<template>
  <div class="relative aspect-video overflow-hidden rounded-[20px] bg-panel">
    <iframe
      v-if="open"
      :src="src"
      :title="`${label}: ${title}`"
      class="absolute inset-0 w-full h-full border-0"
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowfullscreen
      referrerpolicy="strict-origin-when-cross-origin"
    />
    <button v-else type="button" class="group absolute inset-0 grid place-content-center justify-items-center gap-5 px-6 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-aqua" @click="open = true">
      <span class="stripes absolute inset-y-0 left-0 w-1/3 text-white/[0.05]" aria-hidden="true" />
      <span class="grid place-items-center w-20 h-20 rounded-full bg-aqua text-night transition-transform duration-300 group-hover:scale-110">
        <AppIcon name="play" class="w-7 h-7" />
      </span>
      <span class="font-display font-bold text-2xl">{{ label }}</span>
      <span class="text-sm text-white/60">YouTube</span>
    </button>
  </div>
</template>
