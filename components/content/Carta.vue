<script setup lang="ts">
// Carta junto a su texto, para los tops y curiosidades del blog. En el Markdown:
//   ::carta{img="lugia" name="Lugia" by="Hironobu Yoshida"}
//   Texto…
//   ::
defineProps<{ img: string; name: string; by?: string }>();
</script>

<template>
  <div class="carta not-prose">
    <figure>
      <img :src="`/frames/blog/${img}.webp`" :alt="by ? `${name} — ${by}` : name" v-bind="img.startsWith('pack-') ? { width: 400, height: 600, class: 'pack' } : { width: 320, height: 452 }" loading="lazy" decoding="async" />
      <figcaption v-if="by">Illus. {{ by }}</figcaption>
    </figure>
    <div class="carta-text"><slot /></div>
  </div>
</template>

<style scoped>
.carta {
  display: grid;
  gap: 1.5rem;
  margin: 1.5rem 0 3rem;
}
figure {
  margin: 0 auto;
  width: min(250px, 72vw);
}
img {
  width: 100%;
  height: auto;
  border-radius: 12px;
  box-shadow: 0 24px 48px -16px rgba(0, 0, 0, 0.7);
  transition: transform 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
.pack {
  border-radius: 0;
  box-shadow: none;
  filter: drop-shadow(0 20px 24px rgba(0, 0, 0, 0.6));
}
figcaption {
  margin-top: 0.75rem;
  text-align: center;
  font-size: 0.875rem;
  color: rgba(255, 255, 255, 0.65);
}
.carta-text :deep(p) {
  margin-bottom: 1.1rem;
}
.carta-text :deep(strong) {
  color: #fff;
}
@media (min-width: 640px) {
  .carta {
    grid-template-columns: 250px minmax(0, 1fr);
    gap: 2.25rem;
    align-items: center;
  }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  img:hover {
    transform: rotate(-2deg) scale(1.05);
  }
}
</style>
