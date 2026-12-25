<script setup lang="ts">
import gsap from "gsap";
import { SITE } from "~/data/site";
import type { Lang } from "~/data/topics";
import type { NewsCard } from "~/composables/useNews";

// Una nota: del repositorio (content/) o de un Reportero (servidor del juego)
const props = defineProps<{ lang: Lang }>();
const en = props.lang === "en";
const T = en
  ? { back: "All news", toc: "In this article", min: "min read", sources: "Sources", faq: "Frequently asked questions", more: "Keep reading", by: "By", other: "Leer en español", ctaT: "Play the classic TCG, free", ctaP: "Base Set to Neo Destiny in your browser, on Windows, Mac or Android. No pay-to-win.", play: "Play now", missing: "Article not found" }
  : { back: "Todas las noticias", toc: "En esta nota", min: "min de lectura", sources: "Fuentes", faq: "Preguntas frecuentes", more: "Sigue leyendo", by: "Por", other: "Read in English", ctaT: "Juega el TCG clásico, gratis", ctaP: "De Base Set a Neo Destiny en tu navegador, en Windows, Mac o Android. Sin pagar para ganar.", play: "Jugar ahora", missing: "Post no encontrado" };

const route = useRoute();
const slug = String(route.params.slug);
const { list, read } = useNews();
const photos = (useAppConfig().newsPhotos ?? {}) as Record<string, string>;

type Article = NewsCard & {
  local: any | null; html: string; toc: { id: string; text: string }[]; minutes: number;
  alt?: string; video?: string; sources?: { t: string; u: string }[]; updated?: string;
  keywords?: string[]; faq?: { q: string; a: string }[];
};
const words = (n: any): number =>
  typeof n?.value === "string" ? n.value.split(/\s+/).filter(Boolean).length : (n?.children ?? []).reduce((a: number, c: any) => a + words(c), 0);

const { data: post } = await useAsyncData<Article | null>(`news-${props.lang}-${slug}`, async () => {
  const q = en ? queryContent("en", "blog", slug) : queryContent("blog", slug);
  const local: any = await q.findOne().catch(() => null);
  if (local) {
    return {
      ...local, local, html: "", image: local.image || photoOf(photos, local),
      toc: (local.body?.toc?.links ?? []).map((l: any) => ({ id: l.id, text: l.text })),
      minutes: Math.max(1, Math.round(words(local.body) / 210)),
    };
  }
  const p = await read(slug);
  if (!p || p.lang !== props.lang) return null;
  const { html, toc } = renderMarkdown(p.body ?? "");
  return { ...toCard(p), local: null, html, toc, updated: chileDay(p.updated_at), minutes: Math.max(1, Math.round((p.body ?? "").split(/\s+/).length / 210)) };
});
if (!post.value) throw createError({ statusCode: 404, message: T.missing, fatal: true });
const a = post.value;

const abs = (u: string) => (u.startsWith("http") ? u : encodeURI(SITE.url + u));
const ogImage = a.image ? abs(a.image) : `${SITE.url}/og-image.jpg`;
useSeoMeta({
  title: `${a.title} — NEOTCG`,
  description: a.description,
  ogTitle: a.title,
  ogDescription: a.description,
  ogImage,
  ogType: "article",
  ogLocale: en ? "en_US" : "es_CL",
  ogLocaleAlternate: a.alt ? [en ? "es_CL" : "en_US"] : null,
  ogImageAlt: a.title,
  // Las medidas globales son las de og-image.jpg: con otra imagen serían falsas
  ...(a.image ? { ogImageSecureUrl: ogImage, ogImageType: null, ogImageWidth: null, ogImageHeight: null } : {}),
  articlePublishedTime: a.date,
  twitterTitle: a.title,
  twitterDescription: a.description,
  twitterImage: ogImage,
});
const url = SITE.url + a._path;
useHead({
  htmlAttrs: { lang: props.lang },
  link: a.alt
    ? [
        { rel: "alternate", hreflang: props.lang, href: url },
        { rel: "alternate", hreflang: en ? "es" : "en", href: SITE.url + a.alt },
        { rel: "alternate", hreflang: "x-default", href: en ? SITE.url + a.alt : url },
      ]
    : [],
  script: [{
    type: "application/ld+json",
    // "<" escapado: el título lo puede escribir un Reportero
    innerHTML: JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": ["guias", "top"].includes(a.topic ?? "") ? "BlogPosting" : "NewsArticle",
          headline: a.title, description: a.description, image: ogImage,
          datePublished: a.date, dateModified: a.updated ?? a.date, inLanguage: props.lang, mainEntityOfPage: url,
          ...(a.keywords?.length ? { keywords: a.keywords.join(", ") } : {}),
          author: a.author ? { "@type": "Person", name: a.author } : { "@type": "Organization", name: "NEOTCG", url: SITE.url },
          publisher: { "@type": "Organization", name: "NEOTCG", logo: { "@type": "ImageObject", url: `${SITE.url}/icon-512.png` } },
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Blog", item: SITE.url + blogBase(props.lang) },
            { "@type": "ListItem", position: 2, name: a.title, item: url },
          ],
        },
        ...(a.faq?.length
          ? [{
              "@type": "FAQPage",
              mainEntity: a.faq.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
            }]
          : []),
      ],
    }).replace(/</g, "\\u003c"),
  }],
});

// Relacionadas: primero las del mismo tema
const { data: others } = await useAsyncData(`news-more-${props.lang}-${slug}`, async () => {
  const all = (await list(props.lang)).filter((p) => p._path !== a._path);
  return [...all.filter((p) => p.topic === a.topic), ...all.filter((p) => p.topic !== a.topic)].slice(0, 3);
});

const hero = ref<HTMLElement | null>(null);
const body = ref<HTMLElement | null>(null);
const bar = ref<HTMLElement | null>(null);
const current = ref("");
const pending = usePageIntro(hero, (tl, q) => {
  tl.fromTo(q(".post-cover"), { y: 40, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.8, ease: "power4.out" }, 0.1);
});

useGsap((mm) => {
  // Progreso de lectura: informa, así que también va con movimiento reducido
  gsap.fromTo(bar.value, { scaleX: 0 }, {
    scaleX: 1, ease: "none",
    scrollTrigger: { trigger: body.value, start: "top 80%", end: "bottom bottom", scrub: 0.2 },
  });
  mm.add(MOTION_OK, () => revealOnScroll(".more-item"));
});

let spy: IntersectionObserver | undefined;
onMounted(() => {
  spy = new IntersectionObserver(
    (es) => es.forEach((e) => { if (e.isIntersecting) current.value = e.target.id; }),
    { rootMargin: "-15% 0px -70% 0px" },
  );
  body.value?.querySelectorAll("h2[id]").forEach((h) => spy!.observe(h));
});
onBeforeUnmount(() => spy?.disconnect());
</script>

<template>
  <article class="bg-night text-white min-h-screen">
    <div class="fixed inset-x-0 top-0 z-[850] h-1 pointer-events-none" aria-hidden="true">
      <div ref="bar" class="h-full bg-aqua origin-left scale-x-0" />
    </div>

    <header ref="hero" class="px-4 sm:px-6 md:px-[6vw] pt-28 md:pt-36" :class="{ 'intro-pending': pending }">
      <div class="max-w-[1160px] mx-auto">
        <div class="ix-fade flex flex-wrap items-center justify-between gap-3">
          <NuxtLink :to="blogBase(lang)" class="inline-flex items-center gap-2 min-h-[44px] text-white/70 no-underline hover:text-white transition-colors">
            <AppIcon name="arrow-left" class="w-4 h-4" /> {{ T.back }}
          </NuxtLink>
          <NuxtLink v-if="a.alt" :to="a.alt" class="inline-flex items-center gap-2 min-h-[44px] text-white/70 no-underline hover:text-white transition-colors">
            <AppIcon name="language" class="w-4 h-4" /> {{ T.other }}
          </NuxtLink>
        </div>

        <h1 class="ix-fade mt-5 max-w-[20ch] font-display font-black italic leading-[0.98] text-balance break-words" style="font-size: clamp(2.5rem, 6.2vw, 5.2rem)">
          {{ a.title }}
        </h1>
        <p v-if="a.description" class="ix-fade mt-5 max-w-[62ch] text-white/75 text-lg md:text-xl leading-relaxed">{{ a.description }}</p>
        <p class="ix-fade mt-6 flex flex-wrap items-center gap-x-4 gap-y-1 text-white/60">
          <NuxtLink :to="{ path: blogBase(lang), query: { tema: a.topic ?? 'neotcg' } }" class="rounded-full no-underline focus:outline-none focus-visible:ring-2 focus-visible:ring-aqua"><BlogTopicTag :topic="a.topic" :lang="lang" /></NuxtLink>
          <time :datetime="a.date">{{ formatNewsDate(a.date, lang, true) }}</time>
          <span>{{ a.minutes }} {{ T.min }}</span>
          <span v-if="a.author">{{ T.by }} <b class="font-medium text-white/85">{{ a.author }}</b></span>
        </p>

        <BlogPostCover :title="a.title" :image="a.image" :cover="a.cover" :topic="a.topic" eager class="post-cover ix-hide mt-9 w-full aspect-[16/10] md:aspect-[21/9] rounded-[24px]" />
      </div>
    </header>

    <div class="px-4 sm:px-6 md:px-[6vw] pt-12 md:pt-16 pb-20">
      <div class="max-w-[1160px] mx-auto lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <aside class="mb-10 lg:mb-0">
          <nav v-if="a.toc.length > 1" class="lg:sticky lg:top-28" :aria-label="T.toc">
            <p class="font-display font-bold text-lg">{{ T.toc }}</p>
            <ol class="mt-3 list-none border-l border-white/15">
              <li v-for="l in a.toc" :key="l.id">
                <a
                  :href="`#${l.id}`"
                  class="block -ml-px border-l-2 py-2 pl-4 leading-snug text-[0.95rem] no-underline transition-colors hover:text-white"
                  :class="current === l.id ? 'border-aqua text-white' : 'border-transparent text-white/60'"
                  >{{ l.text }}</a
                >
              </li>
            </ol>
          </nav>
        </aside>

        <div class="min-w-0 max-w-[70ch]">
          <BlogVideo v-if="a.video" :id="a.video" :title="a.title" :lang="lang" class="mb-12" />

          <div ref="body" class="post-body prose prose-lg prose-neocaoh max-w-none">
            <ContentRenderer v-if="a.local" :value="a.local" />
            <!-- renderMarkdown escapa todo lo que escribió el Reportero -->
            <div v-else v-html="a.html" />
          </div>

          <section v-if="a.faq?.length" class="mt-14">
            <h2 class="font-display font-extrabold text-3xl md:text-4xl">{{ T.faq }}</h2>
            <div class="mt-5 grid gap-3">
              <details v-for="f in a.faq" :key="f.q" class="faq group rounded-[18px] bg-white/[0.06] open:bg-white/[0.09] transition-colors">
                <summary class="flex min-h-[56px] cursor-pointer items-center justify-between gap-4 px-5 py-4 text-lg font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-aqua rounded-[18px]">
                  {{ f.q }}
                  <AppIcon name="arrow-right" class="w-4 h-4 flex-none text-aqua rotate-90 transition-transform group-open:-rotate-90" />
                </summary>
                <p class="px-5 pb-5 text-white/75 text-lg leading-relaxed">{{ f.a }}</p>
              </details>
            </div>
          </section>

          <section v-if="a.sources?.length" class="mt-12 border-t border-white/10 pt-6">
            <h2 class="font-display font-bold text-xl">{{ T.sources }}</h2>
            <ul class="mt-3 space-y-2 list-none">
              <li v-for="s in a.sources" :key="s.u">
                <a :href="s.u" target="_blank" rel="noopener" class="text-white/70 underline decoration-white/30 underline-offset-4 hover:text-aqua">{{ s.t }}</a>
              </li>
            </ul>
          </section>

          <aside class="mt-14 rounded-[24px] bg-indigo p-7 md:p-9">
            <p class="font-display font-black italic text-3xl md:text-4xl leading-none text-balance">{{ T.ctaT }}</p>
            <p class="mt-3 text-white/80 leading-relaxed">{{ T.ctaP }}</p>
            <NuxtLink to="/play" class="btn-primary mt-6"><AppIcon name="play" class="w-4 h-4" /> {{ T.play }}</NuxtLink>
          </aside>
        </div>
      </div>
    </div>

    <section v-if="others?.length" class="px-4 sm:px-6 md:px-[6vw] pb-28">
      <div class="max-w-[1160px] mx-auto border-t border-white/10 pt-12">
        <h2 class="font-display font-black italic text-4xl md:text-5xl leading-none">{{ T.more }}</h2>
        <div class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <BlogPostCard v-for="p in others" :key="p._path" :post="p" :lang="lang" class="more-item" />
        </div>
      </div>
    </section>
  </article>
</template>

<style scoped>
.faq summary {
  list-style: none;
}
.faq summary::-webkit-details-marker {
  display: none;
}
</style>
