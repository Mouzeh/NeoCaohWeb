<script setup lang="ts">
import type { NewsCard } from "~/composables/useNews";
import { topicColor, type Lang } from "~/data/topics";

const props = defineProps<{ post: NewsCard; featured?: boolean; lang?: Lang }>();
const lang = computed<Lang>(() => props.lang ?? (props.post._path.startsWith("/en/") ? "en" : "es"));
const date = computed(() => formatNewsDate(props.post.date, lang.value, true));
</script>

<template>
  <NuxtLink
    :to="post._path"
    class="card group flex flex-col no-underline rounded-[26px] p-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-aqua"
    :class="featured ? 'lg:grid lg:grid-cols-[1.3fr_1fr]' : ''"
    :style="{ '--c': topicColor(post.topic) }"
  >
    <BlogPostCover
      :title="post.title"
      :image="post.image"
      :cover="post.cover"
      :topic="post.topic"
      :eager="featured"
      class="w-full aspect-[16/10] rounded-[18px]"
      :class="featured ? 'lg:aspect-auto lg:min-h-[430px]' : ''"
    />
    <div class="flex flex-1 flex-col px-4 pt-5 pb-3" :class="featured ? 'lg:px-10 lg:pt-9 lg:pb-6' : ''">
      <BlogTopicTag :topic="post.topic" :label="post.tag" :lang="lang" class="self-start" />
      <component
        :is="featured ? 'h2' : 'h3'"
        class="font-display font-extrabold leading-[1.08] text-white mt-4 [text-wrap:pretty]"
        :class="featured ? 'text-[2.1rem] md:text-[2.9rem] lg:mt-6' : 'text-[1.7rem]'"
      >
        {{ post.title }}
      </component>
      <p v-if="post.description" class="mt-3 text-white/70 leading-relaxed" :class="featured ? 'text-lg' : 'line-clamp-2'">
        {{ post.description }}
      </p>
      <div class="mt-auto pt-6 flex items-center justify-between gap-4">
        <p class="text-[0.9rem] leading-snug text-white/65">
          <time :datetime="post.date">{{ date }}</time>
          <span v-if="post.author" class="block text-white/85">{{ lang === "en" ? "By" : "Por" }} {{ post.author }}</span>
        </p>
        <span class="go" aria-hidden="true"><AppIcon name="arrow-right" class="w-4 h-4" /></span>
      </div>
    </div>
  </NuxtLink>
</template>

<style scoped>
.card {
  background: #1b1644;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07);
  transition: transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.35s, box-shadow 0.35s;
}
.go {
  display: grid;
  place-items: center;
  flex: none;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 999px;
  color: #fff;
  background: rgba(255, 255, 255, 0.09);
  transition: background-color 0.3s, color 0.3s, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@media (hover: hover) {
  .card:hover {
    background: #231d58;
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 45%, transparent);
  }
  .card:hover .go {
    background: var(--c);
    color: #100d26;
  }
}
@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .card:hover {
    transform: translateY(-6px);
  }
  .card:hover .go {
    transform: translateX(3px);
  }
}
</style>
