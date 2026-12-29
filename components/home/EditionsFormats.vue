<script setup lang="ts">
import { EDITIONS, ERA_LABEL, FORMATS } from "~/data/editions";

// Ediciones disponibles y formatos de juego. lang="en" usa los textos en inglés (/en).
const props = withDefaults(defineProps<{ lang?: "es" | "en" }>(), { lang: "es" });
const en = computed(() => props.lang === "en");

const eras = computed(() =>
  (["Base", "Gym", "Neo", "Otras"] as const).map((era) => ({
    era,
    label: en.value ? { Base: "Base era", Gym: "Gym era", Neo: "Neo era", Otras: "Collections & promos" }[era] : ERA_LABEL[era],
    sets: EDITIONS.filter((e) => e.era === era),
  })),
);

const root = ref<HTMLElement | null>(null);
useGsap((mm) => {
  mm.add(MOTION_OK, () => {
    revealOnScroll(".sec-head", { y: 30 });
    revealOnScroll(".ed-card");
  });
}, root);
</script>

<template>
  <section ref="root" class="relative bg-night text-white px-6 md:px-[6vw] py-24 overflow-hidden">
    <div class="max-w-[1300px] mx-auto">
      <div class="sec-head mb-10">
        <span class="sec-head-sub text-aqua">
          <span class="stripes w-8 h-5 text-aqua" />
          {{ en ? "Every classic set" : "Todas las ediciones" }}
        </span>
        <h2 class="sec-head-big text-white">{{ en ? "sets" : "ediciones" }}</h2>
      </div>
      <p class="max-w-[720px] text-lg text-white/70 leading-relaxed">
        <template v-if="en">
          Over 1,000 vintage cards: the whole WotC era, from Base Set to Neo Destiny, plus Southern Islands, Legendary Collection and
          the Wizards promos.
        </template>
        <template v-else>
          Más de 1.000 cartas clásicas: toda la era WotC, de Base Set a Neo Destiny, más Southern Islands, Legendary Collection y las
          promos de Wizards.
        </template>
      </p>

      <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div v-for="g in eras" :key="g.era" class="ed-card spot relative rounded-[24px] bg-panel p-6 ring-1 ring-white/[0.06]">
          <h3 class="font-mono text-[0.7rem] uppercase tracking-[0.22em] text-aqua">{{ g.label }}</h3>
          <ul class="mt-4 space-y-2.5">
            <li v-for="s in g.sets" :key="s.name" class="flex items-baseline gap-2">
              <span class="font-display font-black italic uppercase text-xl leading-tight">{{ s.name }}</span>
              <span v-if="!en && s.es" class="text-sm text-white/50">· {{ s.es }}</span>
              <span class="ml-auto font-mono text-xs text-white/35">{{ s.year }}</span>
            </li>
          </ul>
        </div>
      </div>

      <div class="sec-head mt-24 mb-10">
        <span class="sec-head-sub text-aqua">
          <span class="stripes w-8 h-5 text-aqua" />
          {{ en ? "Play your way" : "Elige cómo jugar" }}
        </span>
        <h2 class="sec-head-big text-white">{{ en ? "formats" : "formatos" }}</h2>
      </div>
      <ul class="grid gap-4 md:grid-cols-2 lg:grid-cols-3 [&:has(details[open])]:items-start">
        <li
          v-for="f in FORMATS"
          :key="f.id"
          class="ed-card spot relative rounded-[24px] bg-panel p-6 pl-7 ring-1 ring-white/[0.06] overflow-hidden"
        >
          <span class="absolute left-0 top-0 bottom-0 w-1.5" :style="{ background: f.color }" aria-hidden="true" />
          <span
            class="absolute -right-12 -top-12 w-40 h-40 rounded-full blur-3xl opacity-20"
            :style="{ background: f.color }"
            aria-hidden="true"
          />
          <!-- Logo del formato (si tiene); el nombre queda debajo para lectores y buscadores -->
          <div v-if="f.logo" class="relative h-20 flex items-center">
            <img
              :src="f.logo"
              :alt="en ? f.en : f.name"
              class="max-h-20 max-w-full w-auto object-contain drop-shadow-[0_6px_14px_rgba(0,0,0,0.45)]"
              loading="lazy"
              decoding="async"
            />
          </div>
          <h3
            class="relative flex items-center gap-2.5 font-display font-black italic uppercase leading-none"
            :class="f.logo ? 'mt-3 text-lg' : 'text-3xl'"
            :style="{ color: f.color }"
          >
            <svg v-if="f.flag === 'AR'" viewBox="0 0 30 20" class="w-9 h-6 shrink-0 rounded-[3px] ring-1 ring-white/30" role="img" aria-label="Argentina">
              <rect width="30" height="20" fill="#74ACDF" />
              <rect y="6.67" width="30" height="6.66" fill="#FFF" />
              <circle cx="15" cy="10" r="2.2" fill="#F6B40E" stroke="#85340A" stroke-width="0.4" />
            </svg>
            <svg v-else-if="f.flag === 'CL'" viewBox="0 0 30 20" class="w-9 h-6 shrink-0 rounded-[3px] ring-1 ring-white/30" role="img" aria-label="Chile">
              <rect width="30" height="20" fill="#FFF" />
              <rect y="10" width="30" height="10" fill="#D52B1E" />
              <rect width="10" height="10" fill="#0039A6" />
              <polygon points="5,2 5.9,4.6 8.6,4.6 6.4,6.2 7.2,8.8 5,7.2 2.8,8.8 3.6,6.2 1.4,4.6 4.1,4.6" fill="#FFF" />
            </svg>
            {{ en ? f.en : f.name }}
            <span
              v-if="f.soon"
              class="ml-1 rounded-full px-2.5 py-1 font-mono not-italic text-[0.6rem] tracking-[0.18em] text-night"
              :style="{ background: f.color }"
              >{{ en ? "SOON" : "PRÓXIMAMENTE" }}</span
            >
          </h3>
          <p class="relative mt-2 text-sm font-medium text-white/85">{{ en ? f.poolEn : f.pool }}</p>
          <p class="relative mt-2 text-sm text-white/60 leading-relaxed">{{ en ? f.noteEn : f.note }}</p>
          <details v-if="f.stars" class="relative mt-3 text-sm">
            <summary class="cursor-pointer py-1.5 font-medium" :style="{ color: f.color }">
              {{ en ? "See the star list" : "Ver la lista de estrellas" }}
            </summary>
            <dl class="mt-2 space-y-3">
              <div v-for="row in f.stars" :key="row.stars">
                <dt :style="{ color: f.color }">
                  <span aria-hidden="true">{{ "★".repeat(row.stars) }}</span>
                  <span class="sr-only">{{ row.stars }} {{ en ? (row.stars > 1 ? "stars" : "star") : row.stars > 1 ? "estrellas" : "estrella" }}</span>
                </dt>
                <dd class="mt-0.5 text-white/75 leading-relaxed">
                  {{ row.cards.map((c) => (c.set ? `${c.name} (${(en && c.setEn) || c.set})` : c.name)).join(", ") }}
                </dd>
              </div>
            </dl>
            <p class="mt-3 text-white/60 leading-relaxed">
              {{ en ? "Reprints with the same text are worth the same." : "Las reimpresiones con el mismo texto valen lo mismo." }}
            </p>
          </details>
        </li>
      </ul>
    </div>
  </section>
</template>
