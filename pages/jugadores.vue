<script setup lang="ts">
// Directorio público de jugadores: últimos registrados + lista con búsqueda.
// Se renderiza en el servidor (buscadores ven los nombres) y luego filtra en vivo.

type Player = { username: string; joined: string; wins: number; losses: number; rank: string; points: number; decks: number };
type PlayersResp = {
  latest: { username: string; created_at: string }[];
  total: number;
  registered: number;
  season: string;
  page: number;
  page_size: number;
  players: Player[];
};

usePageSeo({
  title: "Jugadores de NEOTCG — últimos registrados y comunidad",
  description:
    "Lista de entrenadores de NEOTCG (NeoCaoh), el simulador Pokémon TCG gratis en español: últimos jugadores registrados, rango de la temporada, victorias y mazos publicados.",
});

const api = useRuntimeConfig().public.gameApi as string;
const route = useRoute();
const router = useRouter();

const ORDERS = [
  { key: "recientes", label: "Recientes" },
  { key: "ranking", label: "Ranking" },
  { key: "nombre", label: "A–Z" },
];
const order = computed(() => String(route.query.orden || "recientes"));
const page = computed(() => Math.max(1, Number(route.query.p) || 1));
const search = ref(String(route.query.q || ""));

const { data, pending, error } = await useAsyncData(
  "players",
  () =>
    $fetch<PlayersResp>(`${api}/api/stats/players`, {
      query: { orden: order.value, page: page.value, q: String(route.query.q || "") || undefined },
    }),
  { watch: [() => route.query] },
);

function setQuery(patch: Record<string, string | number | undefined>) {
  const q: Record<string, any> = { ...route.query, ...patch };
  if (!("p" in patch)) delete q.p;
  for (const k of Object.keys(q)) if (q[k] === "" || q[k] === undefined || (k === "p" && q[k] === 1)) delete q[k];
  router.replace({ query: q });
}
let timer: ReturnType<typeof setTimeout> | undefined;
watch(search, (v) => {
  clearTimeout(timer);
  timer = setTimeout(() => setQuery({ q: v.trim() || undefined }), 350);
});

const pages = computed(() => (data.value ? Math.max(1, Math.ceil(data.value.total / data.value.page_size)) : 1));

const RANK_META: Record<string, { label: string; color: string }> = {
  DIAMOND: { label: "Diamante", color: "#7FE7FF" },
  PLATINUM: { label: "Platino", color: "#5FE3D2" },
  GOLD: { label: "Oro", color: "#FFD43B" },
  SILVER: { label: "Plata", color: "#C9CEDB" },
  BRONZE: { label: "Bronce", color: "#E0894A" },
  UNRANKED: { label: "Sin clasificar", color: "rgba(255,255,255,0.35)" },
};
const rankOf = (r: string) => RANK_META[r] ?? { label: r, color: "#fff" };

const toDate = (s: string) => new Date(s.replace(" ", "T") + "Z");
const fmtDate = (s: string) => toDate(s).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" });
function ago(s: string) {
  const min = Math.round((Date.now() - toDate(s).getTime()) / 60000);
  if (min < 2) return "recién";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 31) return `hace ${d} día${d === 1 ? "" : "s"}`;
  return fmtDate(s);
}
const initial = (n: string) => n.slice(0, 1).toUpperCase();
const hue = (n: string) => [...n].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);

// Lista para buscadores e IAs
useHead(() => ({
  script: data.value
    ? [
        {
          type: "application/ld+json",
          innerHTML: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Jugadores de NEOTCG",
            url: "https://www.neotcg.cl/jugadores",
            inLanguage: "es",
            about: { "@type": "VideoGame", name: "NEOTCG", url: "https://www.neotcg.cl/" },
            mainEntity: {
              "@type": "ItemList",
              name: "Últimos jugadores registrados",
              numberOfItems: data.value.latest.length,
              itemListElement: data.value.latest.map((p, i) => ({ "@type": "ListItem", position: i + 1, name: p.username })),
            },
          }),
        },
      ]
    : [],
}));
</script>

<template>
  <div class="bg-night text-white min-h-screen">
    <PageHero
      sub="Comunidad"
      big="trainers"
      :title="['Los', 'entrenadores']"
      description="Quién se acaba de sumar, quién lidera la temporada y quién comparte sus mazos. Se actualiza cada minuto."
    >
      <div v-if="data" class="flex flex-wrap gap-6">
        <div>
          <p class="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-white/55">Registrados</p>
          <p class="font-display font-black italic text-4xl">{{ data.registered.toLocaleString("es-CL") }}</p>
        </div>
        <div>
          <p class="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-white/55">Temporada</p>
          <p class="font-display font-black italic text-2xl mt-2">{{ data.season }}</p>
        </div>
      </div>
    </PageHero>

    <section class="px-4 md:px-[6vw] pt-12 pb-28">
      <div class="max-w-[1300px] mx-auto">
        <p v-if="error" class="auth-error" role="alert">
          <AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />No se pudo cargar la lista. Inténtalo en un momento.
        </p>

        <!-- Últimos registrados -->
        <template v-if="data?.latest.length">
          <h2 class="sec-head-sub text-aqua text-sm mb-4"><span class="stripes w-8 h-5 text-aqua" />Recién llegados</h2>
          <ol class="flex gap-3 overflow-x-auto pb-3 -mx-4 px-4 md:mx-0 md:px-0 snap-x">
            <li
              v-for="(p, i) in data.latest"
              :key="p.username"
              class="snap-start shrink-0 w-[150px] rounded-[20px] bg-panel p-4 ring-1 ring-white/[0.06]"
              :class="i === 0 ? 'ring-aqua/60' : ''"
            >
              <span
                class="grid place-items-center w-12 h-12 rounded-full font-display font-black italic text-2xl text-night"
                :style="{ background: `hsl(${hue(p.username)} 75% 70%)` }"
                aria-hidden="true"
                >{{ initial(p.username) }}</span
              >
              <p class="mt-3 font-display font-black italic uppercase text-lg leading-tight truncate" :title="p.username">{{ p.username }}</p>
              <p class="text-xs text-white/50">
                <time :datetime="toDate(p.created_at).toISOString()">{{ ago(p.created_at) }}</time>
              </p>
              <span v-if="i === 0" class="mt-2 inline-block rounded-full bg-aqua px-2 py-0.5 text-[0.65rem] font-bold uppercase text-night">El más nuevo</span>
            </li>
          </ol>
        </template>

        <!-- Directorio -->
        <div class="mt-12 flex flex-wrap items-center gap-3 mb-6">
          <h2 class="font-display font-black italic uppercase text-4xl mr-auto">
            Todos <span v-if="data" class="text-white/40">{{ data.total.toLocaleString("es-CL") }}</span>
          </h2>
          <label class="relative">
            <span class="sr-only">Buscar jugador</span>
            <AppIcon name="search" class="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-white/40" />
            <input v-model="search" type="search" placeholder="Buscar jugador" maxlength="24" class="auth-field !pl-10 !h-11 w-[220px]" />
          </label>
          <div class="flex gap-1 rounded-full bg-white/[0.05] p-1" role="tablist" aria-label="Orden">
            <button
              v-for="o in ORDERS"
              :key="o.key"
              type="button"
              role="tab"
              :aria-selected="order === o.key"
              class="px-3.5 py-1.5 rounded-full text-sm"
              :class="order === o.key ? 'bg-white text-night font-medium' : 'text-white/65'"
              @click="setQuery({ orden: o.key === 'recientes' ? undefined : o.key })"
            >
              {{ o.label }}
            </button>
          </div>
        </div>

        <div class="rounded-[24px] bg-panel overflow-hidden" :class="pending ? 'opacity-60' : ''">
          <table class="w-full text-left">
            <thead class="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-white/45">
              <tr class="border-b border-white/[0.06]">
                <th class="px-4 py-3 font-normal">Jugador</th>
                <th class="px-4 py-3 font-normal">Rango</th>
                <th class="px-4 py-3 font-normal hidden sm:table-cell text-right">V / D</th>
                <th class="px-4 py-3 font-normal hidden md:table-cell text-right">Mazos</th>
                <th class="px-4 py-3 font-normal hidden sm:table-cell text-right">Se unió</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-white/[0.05]">
              <tr v-if="data && !data.players.length">
                <td colspan="5" class="px-4 py-8 text-center text-white/50">Nadie con ese nombre.</td>
              </tr>
              <tr v-for="p in data?.players ?? []" :key="p.username" class="hover:bg-white/[0.03]">
                <td class="px-4 py-3">
                  <span class="flex items-center gap-3 min-w-0">
                    <span
                      class="grid place-items-center w-8 h-8 shrink-0 rounded-full font-display font-black italic text-night"
                      :style="{ background: `hsl(${hue(p.username)} 75% 70%)` }"
                      aria-hidden="true"
                      >{{ initial(p.username) }}</span
                    >
                    <span class="font-medium truncate">{{ p.username }}</span>
                  </span>
                </td>
                <td class="px-4 py-3">
                  <span class="text-sm font-medium" :style="{ color: rankOf(p.rank).color }">{{ rankOf(p.rank).label }}</span>
                  <span v-if="p.rank !== 'UNRANKED'" class="ml-1 font-mono text-xs text-white/45">{{ p.points }} pts</span>
                </td>
                <td class="px-4 py-3 hidden sm:table-cell text-right font-mono text-sm text-white/70">{{ p.wins }} / {{ p.losses }}</td>
                <td class="px-4 py-3 hidden md:table-cell text-right">
                  <NuxtLink v-if="p.decks" :to="`/mazos?q=${encodeURIComponent(p.username)}`" class="text-aqua hover:underline text-sm">{{ p.decks }}</NuxtLink>
                  <span v-else class="text-white/30 text-sm">—</span>
                </td>
                <td class="px-4 py-3 hidden sm:table-cell text-right text-sm text-white/55">{{ fmtDate(p.joined) }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <nav v-if="pages > 1" class="mt-8 flex items-center justify-center gap-3" aria-label="Páginas">
          <button type="button" class="btn-outline !py-2" :disabled="page <= 1" @click="setQuery({ p: page - 1 })">
            <AppIcon name="arrow-left" class="w-4 h-4" /> Anterior
          </button>
          <span class="font-mono text-sm text-white/60">{{ page }} / {{ pages }}</span>
          <button type="button" class="btn-outline !py-2" :disabled="page >= pages" @click="setQuery({ p: page + 1 })">
            Siguiente <AppIcon name="arrow-right" class="w-4 h-4" />
          </button>
        </nav>

        <p class="mt-10 text-center text-white/55">
          ¿Aún no tienes cuenta? <NuxtLink to="/registro" class="auth-link">Crea la tuya gratis</NuxtLink> y aparece aquí.
        </p>
      </div>
    </section>
  </div>
</template>
