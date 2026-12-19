<script setup lang="ts">
import { SITE } from "~/data/site";
import { SCREENSHOTS, shotUrl } from "~/data/screenshots";

// Preguntas frecuentes (van al JSON-LD: Google y las IAs las leen)
const FAQ_ES = [
  { q: "¿Qué es NEOTCG?", a: "NEOTCG (también llamado NeoCaoh) es un simulador gratuito del Pokémon TCG clásico hecho por la comunidad hispana. Incluye Base Set, Jungle, Fossil, Team Rocket, Gym Heroes, Gym Challenge, toda la era Neo, Southern Islands y Legendary Collection." },
  { q: "¿NEOTCG es gratis?", a: "Sí. Es 100 % gratis y sin pagar para ganar. Es un proyecto de fans sin fines de lucro que se mantiene con donaciones." },
  { q: "¿Dónde se juega?", a: "En el navegador en neotcg.cl/play, o descargando el juego para Windows, Mac o Android. La cuenta y los mazos son los mismos en todas las plataformas." },
  { q: "¿Puedo compartir mis mazos?", a: "Sí. En neotcg.cl/mazos publicas un mazo como público (cualquiera lo valora y lo copia) o privado (solo tú lo ves y lo importas al juego con su código NEO-XXXXX)." },
  { q: "¿Qué formatos hay?", a: "En el juego: Base-Neo (el principal), Base-Neo Argentina, Base (solo Base Set), Base-Jungla y Base-Jungla-Fósil. También presentamos Base-Neo Chileno (guía Old School Santiago), Rocket On (de Team Rocket a Neo), Rombo Círculo (solo comunes y poco comunes) y Hall of Fame (próximamente)." },
  { q: "¿Qué modos de juego tiene?", a: "Partidas casuales y ranked con temporadas mensuales, torneos (eliminación directa y suizo), Castillo de Batalla contra la COM, líderes de gimnasio, intercambio GTS y el formato Base-Neo con rulings oficiales de WotC." },
  { q: "¿Está afiliado a Nintendo o The Pokémon Company?", a: "No. Es un proyecto de fans no oficial, sin relación con Nintendo, Game Freak, Creatures ni The Pokémon Company." },
];

// Datos estructurados: sitio, organización y juego
useHead({
  script: [
    {
      type: "application/ld+json",
      innerHTML: JSON.stringify({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebSite",
            "@id": `${SITE.url}/#website`,
            url: `${SITE.url}/`,
            name: "NEOTCG",
            alternateName: ["NeoCaoh", "Neo TCG"],
            inLanguage: ["es", "en"],
            publisher: { "@id": `${SITE.url}/#org` },
            potentialAction: {
              "@type": "SearchAction",
              target: { "@type": "EntryPoint", urlTemplate: `${SITE.url}/mazos?q={search_term_string}` },
              "query-input": "required name=search_term_string",
            },
          },
          {
            "@type": "Organization",
            "@id": `${SITE.url}/#org`,
            name: "NEOTCG",
            alternateName: "NeoCaoh",
            url: `${SITE.url}/`,
            logo: `${SITE.url}/icon-512.png`,
            email: SITE.email,
            sameAs: [SITE.instagram, SITE.facebook, SITE.discord],
          },
          {
            "@type": "VideoGame",
            "@id": `${SITE.url}/#game`,
            name: "NEOTCG",
            alternateName: ["NeoCaoh", "Neo TCG", "NEOTCG — Simulador Pokémon TCG"],
            url: `${SITE.url}/`,
            image: `${SITE.url}/og-image.jpg`,
            screenshot: SCREENSHOTS.map((x) => encodeURI(SITE.url + shotUrl(x.file))),
            description:
              "Simulador gratuito de Pokémon TCG para la comunidad hispana. Más de 1.000 cartas clásicas (Base Set, Jungle, Fossil, Team Rocket, Gym, era Neo y Legendary Collection): arma tu mazo y juega online en ranking, torneos y casual.",
            inLanguage: ["es", "en"],
            genre: ["Juego de cartas coleccionables", "Estrategia"],
            gamePlatform: ["Windows", "macOS", "Android", "Navegador web"],
            playMode: ["MultiPlayer", "SinglePlayer"],
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
            publisher: { "@id": `${SITE.url}/#org` },
          },
          {
            "@type": "FAQPage",
            inLanguage: "es",
            mainEntity: FAQ_ES.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
          },
        ],
      }),
    },
  ],
});

const { activate } = useReveal();
const showLoader = ref(true);
const isFirstVisit = ref(true);
const heroIntroReady = useState("hero-intro-ready", () => false);

onMounted(() => {
  // Check if user has visited before
  const hasVisited = localStorage.getItem("neocaoh-visited");
  if (hasVisited) {
    isFirstVisit.value = false;
    showLoader.value = false;
    heroIntroReady.value = true;
    activate();
  }
});

const onLoaderComplete = () => {
  showLoader.value = false;
  heroIntroReady.value = true;
  localStorage.setItem("neocaoh-visited", "true");
  activate();
};
</script>

<template>
  <div>
    <!-- Initial Loader (only on first visit) -->
    <InitialLoader
      v-if="isFirstVisit && showLoader"
      @loaded="onLoaderComplete"
    />

    <!-- Main Content -->
    <div
      class="transition-opacity duration-700"
      :class="{ 'opacity-0': showLoader }"
    >
      <HomeHeroScroll />
      <HomeTypesBar />
      <HomeStatsStrip />
      <HomeFeaturesGrid />
      <HomeScreenshotsGallery />
      <HomeCreatorVideo />
      <HomeStorySection />
      <HomeEditionsFormats />
      <HomeCardsTeaser />
      <HomeNewsSection />
      <HomeCtaSection />
    </div>
  </div>
</template>
