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
</script>

<template>
  <section class="relative bg-night text-white px-6 md:px-[6vw] py-24 overflow-hidden">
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
        <div v-for="g in eras" :key="g.era" class="rounded-[24px] bg-panel p-6 ring-1 ring-white/[0.06]">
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
      <ul class="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <li
          v-for="f in FORMATS"
          :key="f.id"
          class="relative rounded-[24px] bg-panel p-6 pl-7 ring-1 ring-white/[0.06] overflow-hidden"
        >
          <span class="absolute left-0 top-0 bottom-0 w-1.5" :style="{ background: f.color }" aria-hidden="true" />
          <h3 class="font-display font-black italic uppercase text-3xl leading-none" :style="{ color: f.color }">
            {{ en ? f.en : f.name }}
          </h3>
          <p class="mt-2 text-sm font-medium text-white/85">{{ en ? f.poolEn : f.pool }}</p>
          <p class="mt-2 text-sm text-white/60 leading-relaxed">{{ en ? f.noteEn : f.note }}</p>
        </li>
      </ul>
    </div>
  </section>
</template>
