<script setup lang="ts">
import gsap from "gsap";
import { TOPICS, type Lang } from "~/data/topics";
import { SITE } from "~/data/site";

// Portada del blog en un idioma, con filtro por tema (?tema=)
const props = defineProps<{ lang: Lang }>();
const en = props.lang === "en";
const T = en
  ? { sub: "Blog", title: ["Pokémon news", "& guides"], desc: "New TCG expansions, Pokémon games and retro guides for the classic Base-to-Neo era.", all: "All", empty: "Nothing here yet. Try another topic.", other: "Leer en español", seo: "Pokémon TCG news and retro guides — NEOTCG", seoDesc: "Pokémon TCG expansions, Pokémon game news, and retro guides for Base Set, Base-Fossil, Base-Neo and Rocket-On. Clear, sourced and free." }
  : { sub: "Blog", title: ["Noticias", "y guías"], desc: "Expansiones nuevas del TCG, juegos de Pokémon y guías de la era clásica, de Base a Neo.", all: "Todo", empty: "Todavía no hay notas de este tema. Prueba con otro.", other: "Read in English", seo: "Noticias de Pokémon TCG y guías retro — NEOTCG", seoDesc: "Noticias de Pokémon TCG y de los juegos de Pokémon en español, más guías de Base Set, Base-Neo y Rocket-On. Claras y con fuentes." };

usePageSeo({ title: T.seo, description: T.seoDesc });
useHead({
  htmlAttrs: { lang: props.lang },
  link: [
    { rel: "alternate", hreflang: "es", href: `${SITE.url}/blog` },
    { rel: "alternate", hreflang: "en", href: `${SITE.url}/en/blog` },
    { rel: "alternate", hreflang: "x-default", href: `${SITE.url}/blog` },
  ],
});

const { list } = useNews();
const { data: posts } = await useAsyncData(`news-list-${props.lang}`, () => list(props.lang));

const route = useRoute();
const router = useRouter();
const topicOf = (p: { topic?: string }) => p.topic ?? "neotcg";
const topics = computed(() => TOPICS.filter((t) => posts.value?.some((p) => topicOf(p) === t.key)));
const topic = computed(() => topics.value.find((t) => t.key === route.query.tema)?.key ?? null);
const shown = computed(() => (posts.value ?? []).filter((p) => !topic.value || topicOf(p) === topic.value));

const root = ref<HTMLElement | null>(null);
useGsap((mm) => {
  mm.add(MOTION_OK, () => revealOnScroll(".post-item"));
}, root);

async function pick(key: string | null) {
  await router.replace({ query: key ? { tema: key } : {} });
  await nextTick();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !root.value) return;
  gsap.fromTo(
    root.value.querySelectorAll(".post-item"),
    { autoAlpha: 0, y: 18 },
    { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.04, ease: "power3.out", overwrite: true, clearProps: "all" },
  );
}
</script>

<template>
  <div class="bg-night text-white min-h-screen">
    <PageHero :sub="T.sub" big="news" :title="T.title" :description="T.desc" />

    <section ref="root" class="px-4 sm:px-6 md:px-[6vw] pt-12 pb-28">
      <div class="max-w-[1300px] mx-auto">
        <div class="flex flex-wrap items-center gap-2 mb-8" role="group" :aria-label="en ? 'Topics' : 'Temas'">
          <button
            v-for="t in [null, ...topics]"
            :key="t?.key ?? 'all'"
            type="button"
            data-magnetic
            class="h-11 px-5 rounded-full font-display font-bold text-[1.05rem] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-aqua"
            :class="(t?.key ?? null) === topic ? 'bg-white text-night' : 'bg-white/[0.07] text-white/80 hover:bg-white/15 hover:text-white'"
            :aria-pressed="(t?.key ?? null) === topic"
            @click="pick(t?.key ?? null)"
          >
            {{ t ? t[lang] : T.all }}
          </button>
          <NuxtLink :to="en ? '/blog' : '/en/blog'" class="ml-auto inline-flex items-center gap-2 h-11 text-white/70 hover:text-white">
            <AppIcon name="language" class="w-4 h-4" /> {{ T.other }}
          </NuxtLink>
        </div>

        <div v-if="shown.length" class="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <BlogPostCard
            v-for="(post, i) in shown"
            :key="post._path"
            :post="post"
            :lang="lang"
            :featured="i === 0"
            class="post-item"
            :class="i === 0 ? 'sm:col-span-2 lg:col-span-3' : ''"
          />
        </div>
        <p v-else class="text-white/60 text-center py-20">{{ T.empty }}</p>
      </div>
    </section>
  </div>
</template>
