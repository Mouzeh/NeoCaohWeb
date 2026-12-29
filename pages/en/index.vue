<script setup lang="ts">
import { SITE } from "~/data/site";

// English landing page (SEO for English searches). The site itself is in Spanish;
// this page explains the game in English and links to the playable pages.
const title = "NEOTCG — Free Pokémon TCG simulator online (Neo era, Base Set, Gym)";
const description =
  "NEOTCG (NeoCaoh) is a free, fan-made Pokémon Trading Card Game simulator. Build decks with classic Neo Genesis, Discovery, Revelation, Destiny, Base Set, Jungle and Gym cards and play ranked matches online in your browser, on Windows, Mac or Android.";

useSeoMeta({
  title,
  description,
  ogTitle: title,
  ogDescription: description,
  ogLocale: "en_US",
  ogLocaleAlternate: ["es_CL", "es_ES", "es_MX", "es_AR"],
  twitterTitle: title,
  twitterDescription: description,
});

const FAQ = [
  {
    q: "What is NEOTCG?",
    a: "NEOTCG (also known as NeoCaoh) is a free online simulator of the classic Pokémon Trading Card Game. It focuses on the vintage era: Base Set, Jungle, Fossil, Team Rocket, Gym Heroes/Challenge, Neo Genesis, Neo Discovery, Neo Revelation, Neo Destiny and Legendary Collection.",
  },
  {
    q: "Is NEOTCG free?",
    a: "Yes. The game is 100% free to play, with no pay-to-win. It is a non-profit fan project funded by voluntary donations.",
  },
  {
    q: "Where can I play?",
    a: "In any modern web browser at neotcg.cl/play, or with the downloadable clients for Windows, macOS and Android. Your account and decks are the same on every platform.",
  },
  {
    q: "Is the game in English?",
    a: "The interface and community are mainly Spanish-speaking (Chile, Argentina, Mexico, Spain…), but card names and attacks follow the original English cards, so English-speaking players can play without trouble.",
  },
  {
    q: "Which formats can I play?",
    a: "In the game: Base-Neo (the main format), Base-Neo Argentina, Base Set only, Base-Jungle and Base-Jungle-Fossil. We also feature Base-Neo Chile (Old School Santiago guide), Rocket-On (Team Rocket to Neo), Diamond-Circle (commons and uncommons only) and Hall of Fame (every set, up to 8 stars per deck). Play them in casual or ranked matches with monthly seasons, tournaments (single elimination and Swiss), the Battle Castle against the computer and Gym Leader challenges.",
  },
  {
    q: "Can I share or import decks?",
    a: "Yes. Community decks live at neotcg.cl/mazos. Publish a deck as public so anyone can rate and copy it, or keep it private and import it into the game with its NEO-XXXXX code.",
  },
  {
    q: "Is NEOTCG affiliated with Nintendo or The Pokémon Company?",
    a: "No. NEOTCG is an unofficial fan project and is not affiliated with, endorsed or sponsored by Nintendo, Game Freak, Creatures or The Pokémon Company.",
  },
];

const FEATURES = [
  { h: "Real-time online matches", p: "Play against trainers from around the world with an automatic digital referee that applies every card effect and ruling." },
  { h: "Classic sets", p: "Base Set, Jungle, Fossil, Team Rocket, Gym, the whole Neo era, Southern Islands, Legendary Collection and Wizards promos — over 1,000 vintage cards." },
  { h: "Ranked seasons", p: "Monthly ranked ladder with points, ranks from Bronze to Diamond, and an all-time leaderboard." },
  { h: "Deck builder & community decks", p: "Build 60-card decks, check their tier, and share them publicly or keep them private with a code." },
  { h: "Tournaments & events", p: "Community tournaments with Swiss pairings, top cut, exclusive coins, trivia events and battle passes." },
  { h: "Trading (GTS)", p: "Trade cards and packs with other players, open booster packs and complete your collection." },
];

const LINKS = [
  { to: "/play", label: "Play in your browser", sub: "neotcg.cl/play" },
  { to: "/en/download", label: "Download", sub: "Windows · Mac · Android" },
  { to: "/cartas", label: "Card database", sub: "HP, attacks, weaknesses" },
  { to: "/mazos", label: "Community decks", sub: "Rate & copy decks" },
  { to: "/en/blog", label: "News & guides", sub: "TCG, games, retro decks" },
  { to: "/ranking", label: "Leaderboard", sub: "Top players live" },
  { to: "/jugadores", label: "Players", sub: "Newest trainers" },
];

useHead({
  htmlAttrs: { lang: "en" },
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebPage",
            "@id": `${SITE.url}/en#webpage`,
            url: `${SITE.url}/en`,
            name: title,
            description,
            inLanguage: "en",
            isPartOf: { "@id": `${SITE.url}/#website` },
          },
          {
            "@type": "VideoGame",
            "@id": `${SITE.url}/#game`,
            name: "NEOTCG",
            alternateName: ["NeoCaoh", "Neo TCG", "NEOTCG Pokémon TCG Simulator"],
            url: `${SITE.url}/`,
            image: `${SITE.url}/og-image.jpg`,
            description,
            inLanguage: ["es", "en"],
            genre: ["Trading card game", "Strategy", "Card battle"],
            gamePlatform: ["Web browser", "Windows", "macOS", "Android"],
            playMode: ["MultiPlayer", "SinglePlayer"],
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD", availability: "https://schema.org/InStock" },
          },
          {
            "@type": "FAQPage",
            inLanguage: "en",
            mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          },
        ],
      }),
    },
  ],
});
</script>

<template>
  <div class="bg-night text-white" lang="en">
    <PageHero
      sub="English"
      big="neotcg"
      :title="['Free Pokémon TCG', 'simulator']"
      description="Build decks with the classic vintage cards and battle trainers from all over the world — in your browser, on PC, Mac or Android. Free, no pay-to-win."
    >
      <div class="flex flex-wrap gap-3">
        <NuxtLink to="/en/download" class="btn-primary"><AppIcon name="play" class="w-4 h-4" /> Play now — free</NuxtLink>
        <NuxtLink to="/registro" class="btn-outline">Create account</NuxtLink>
        <NuxtLink to="/" class="btn-outline" hreflang="es" lang="es"><AppIcon name="language" class="w-4 h-4" /> Español</NuxtLink>
      </div>
    </PageHero>

    <section class="px-4 md:px-[6vw] pt-14 pb-10">
      <div class="max-w-[1100px] mx-auto">
        <h2 class="font-display font-black italic uppercase text-4xl md:text-5xl leading-none">What is NEOTCG?</h2>
        <p class="mt-5 text-lg text-white/75 leading-relaxed max-w-[760px]">
          <strong class="text-white">NEOTCG</strong> (also called <strong class="text-white">NeoCaoh</strong>) is a fan-made, non-profit
          simulator of the original <strong class="text-white">Pokémon Trading Card Game</strong>. It recreates the vintage era —
          Base Set, Jungle, Fossil, Team Rocket, Gym Heroes and Gym Challenge, Neo Genesis, Neo Discovery, Neo Revelation, Neo Destiny and Legendary
          Collection — with a digital referee that applies every card and official ruling for you. The community is mostly
          Spanish-speaking, but anyone can join.
        </p>

        <ul class="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <li v-for="f in FEATURES" :key="f.h" class="rounded-[24px] bg-panel p-6 ring-1 ring-white/[0.06]">
            <h3 class="font-display font-black italic uppercase text-2xl leading-tight">{{ f.h }}</h3>
            <p class="mt-2 text-white/65 leading-relaxed">{{ f.p }}</p>
          </li>
        </ul>
      </div>
    </section>

    <HomeScreenshotsGallery lang="en" />

    <HomeEditionsFormats lang="en" />

    <section class="px-4 md:px-[6vw] py-10">
      <div class="max-w-[1100px] mx-auto">
        <h2 class="font-display font-black italic uppercase text-4xl leading-none">Get started</h2>
        <ol class="mt-6 grid gap-4 md:grid-cols-3 text-white/75">
          <li class="rounded-[24px] bg-white/[0.04] p-6"><b class="block font-display italic text-3xl text-aqua">1</b>Create a free account — it works on web, PC, Mac and Android.</li>
          <li class="rounded-[24px] bg-white/[0.04] p-6"><b class="block font-display italic text-3xl text-aqua">2</b>Pick your starter deck, open packs and build your own 60-card deck.</li>
          <li class="rounded-[24px] bg-white/[0.04] p-6"><b class="block font-display italic text-3xl text-aqua">3</b>Play casual or ranked matches, join tournaments and climb the ladder.</li>
        </ol>

        <nav class="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="NEOTCG pages">
          <NuxtLink
            v-for="l in LINKS"
            :key="l.to"
            :to="l.to"
            class="flex items-center gap-3 rounded-[20px] bg-panel p-5 ring-1 ring-white/[0.06] hover:ring-aqua transition-colors"
          >
            <span class="min-w-0">
              <span class="block font-display font-black italic uppercase text-xl">{{ l.label }}</span>
              <span class="block text-sm text-white/50">{{ l.sub }}</span>
            </span>
            <AppIcon name="arrow-right" class="ml-auto w-5 h-5 text-aqua shrink-0" />
          </NuxtLink>
        </nav>
      </div>
    </section>

    <section class="px-4 md:px-[6vw] pt-10 pb-28">
      <div class="max-w-[1100px] mx-auto">
        <h2 class="font-display font-black italic uppercase text-4xl leading-none">FAQ</h2>
        <div class="mt-6 space-y-3">
          <details v-for="f in FAQ" :key="f.q" class="group rounded-[20px] bg-panel p-5 ring-1 ring-white/[0.06]">
            <summary class="cursor-pointer list-none flex items-center gap-3 font-medium text-lg">
              {{ f.q }}
              <AppIcon name="plus" class="ml-auto w-4 h-4 shrink-0 transition-transform group-open:rotate-45" />
            </summary>
            <p class="mt-3 text-white/70 leading-relaxed">{{ f.a }}</p>
          </details>
        </div>
        <p class="mt-10 text-sm text-white/45">
          Pokémon and all related names are trademarks of Nintendo, Game Freak, Creatures and The Pokémon Company. NEOTCG is an
          unofficial fan project, not affiliated with or endorsed by them. Contact: {{ SITE.email }}
        </p>
      </div>
    </section>
  </div>
</template>
