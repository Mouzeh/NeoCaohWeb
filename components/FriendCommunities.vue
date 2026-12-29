<script setup lang="ts">
import { PARTNERS } from "~/data/partners";

// Comunidades amigas (afiliados): franja sobre el pie de página en todo el sitio.
const route = useRoute();
const en = computed(() => route.path === "/en" || route.path.startsWith("/en/"));
// Texto corto del enlace: sin https:// ni www., y las cuentas de Instagram como @usuario
const host = (u: string) => {
  const h = u.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
  const ig = h.match(/^instagram\.com\/([^/?#]+)$/);
  return ig ? `@${ig[1]}` : h;
};
</script>

<template>
  <section class="relative bg-night text-white px-6 md:px-[6vw] pt-20 pb-4" aria-labelledby="friends-title">
    <div class="max-w-[1300px] mx-auto">
      <div class="flex flex-wrap items-end gap-4 mb-8">
        <div>
          <span class="flex items-center gap-2 font-display font-bold text-[0.68rem] tracking-[0.3em] uppercase text-aqua">
            <span class="stripes w-5 h-3 text-aqua" aria-hidden="true" />
            {{ en ? "Affiliates" : "Afiliados" }}
          </span>
          <h2 id="friends-title" class="mt-2 font-display font-black italic uppercase text-4xl md:text-5xl leading-none">
            {{ en ? "Friend communities" : "Comunidades amigas" }}
          </h2>
        </div>
        <p class="ml-auto max-w-[420px] text-sm text-white/55">
          {{ en ? "Leagues and groups that keep classic Pokémon TCG alive. Go play with them in person too." : "Ligas y grupos que mantienen vivo el Pokémon TCG clásico. Ve a jugar con ellos también en persona." }}
        </p>
      </div>

      <ul class="grid gap-4 md:grid-cols-2">
        <li v-for="p in PARTNERS" :key="p.url" class="min-w-0">
          <article
            class="spot group relative h-full overflow-hidden rounded-[28px] bg-panel ring-1 ring-white/[0.07] p-6 md:p-7 transition-[transform,box-shadow] duration-300 hover:-translate-y-1"
            :style="{ boxShadow: `0 24px 60px -32px ${p.color}66` }"
          >
            <!-- Brillo y franjas del color de la comunidad -->
            <span class="absolute -right-16 -top-16 w-56 h-56 rounded-full blur-3xl opacity-25" :style="{ background: p.color }" aria-hidden="true" />
            <span class="stripes absolute right-0 bottom-0 w-40 h-24 opacity-[0.08]" :style="{ color: p.color }" aria-hidden="true" />

            <div class="relative flex flex-col sm:flex-row sm:items-start gap-4 sm:gap-5">
              <img
                v-if="p.logo"
                :src="p.logo"
                :alt="p.name"
                class="shrink-0 w-28 sm:w-32 md:w-36 h-auto object-contain -rotate-2 drop-shadow-[0_8px_18px_rgba(0,0,0,0.5)]"
                loading="lazy"
                decoding="async"
              />
              <span
                v-else
                class="grid place-items-center shrink-0 w-16 h-16 rounded-2xl font-display font-black italic text-2xl text-night -rotate-3 shadow-[4px_4px_0_rgba(0,0,0,0.5)]"
                :style="{ background: p.color }"
                aria-hidden="true"
                >{{ p.short }}</span
              >
              <div class="min-w-0">
                <p class="font-mono text-[0.65rem] uppercase tracking-[0.2em]" :style="{ color: p.color }">
                  {{ en ? p.tagEn : p.tag }}<template v-if="p.city"> · {{ p.city }}</template>
                </p>
                <h3 class="mt-1 font-display font-black italic uppercase text-2xl sm:text-3xl leading-none break-words">{{ p.name }}</h3>
              </div>
            </div>

            <p class="relative mt-5 text-white/70 leading-relaxed">{{ en ? p.descEn : p.desc }}</p>

            <div class="relative mt-6 flex flex-wrap items-center gap-2">
              <a :href="p.url" target="_blank" rel="noopener" class="btn-primary !py-2.5 !px-5 max-w-full min-w-0 !tracking-[0.06em]">
                <AppIcon name="globe" class="w-4 h-4 shrink-0" /> <span class="truncate">{{ host(p.url) }}</span>
              </a>
              <a
                v-for="l in p.links ?? []"
                :key="l.url"
                :href="l.url"
                target="_blank"
                rel="noopener noreferrer"
                class="grid place-items-center w-11 h-11 rounded-full bg-white/[0.06] ring-1 ring-white/10 text-white/75 hover:text-white hover:ring-white/40 transition-colors"
                :aria-label="`${p.name} ${en ? 'on' : 'en'} ${l.label}`"
              >
                <AppIcon :name="l.label === 'Instagram' ? 'instagram' : 'facebook'" class="w-5 h-5" />
              </a>
            </div>
          </article>
        </li>

        <!-- Invitación a sumarse -->
        <li class="min-w-0">
          <NuxtLink
            to="/contacto"
            class="flex h-full min-h-[200px] flex-col justify-center rounded-[28px] border-2 border-dashed border-white/15 p-6 md:p-7 text-white/60 hover:border-aqua hover:text-white transition-colors"
          >
            <AppIcon name="plus" class="w-8 h-8 text-aqua" />
            <p class="mt-4 font-display font-black italic uppercase text-2xl leading-none">
              {{ en ? "Run a league or group?" : "¿Tienes una liga o grupo?" }}
            </p>
            <p class="mt-2 text-sm">
              {{ en ? "Write to us and we'll add your community here." : "Escríbenos y sumamos tu comunidad a esta sección." }}
            </p>
          </NuxtLink>
        </li>
      </ul>
    </div>
  </section>
</template>
