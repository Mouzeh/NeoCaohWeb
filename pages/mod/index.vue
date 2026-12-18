<script setup lang="ts">
import gsap from "gsap";
import "~/assets/css/mod-panel.css";

// Panel mod: solo se dibuja en el navegador (routeRules /mod: ssr false) y no se indexa.
useHead({
  title: "Panel mod — NeoTCG",
  meta: [
    { name: "robots", content: "noindex, nofollow" },
    { name: "referrer", content: "no-referrer" },
  ],
});

const account = useAccount();
const { call, powerDraft } = useModPanel();

type Me = { username: string; role: number; can_write: boolean; can_write_powers?: boolean };
const me = ref<Me | null>(null);
const gate = ref<"loading" | "signin" | "denied" | "ok">("loading");
const gateMsg = ref("");

const SECTIONS = [
  { key: "packs", label: "Sobres de Jungla", hint: "Ratios de rareza" },
  { key: "tiers", label: "Poder de cartas", hint: "Base Set y Jungla" },
  { key: "sim", label: "Simulador DeckCon", hint: "Tier de un mazo" },
  { key: "economy", label: "Economía", hint: "Monedas y gastos" },
] as const;
type SectionKey = (typeof SECTIONS)[number]["key"];

const route = useRoute();
const router = useRouter();
const active = ref<SectionKey>(
  (SECTIONS.find((s) => s.key === route.query.s)?.key ?? "packs") as SectionKey,
);
const ROLE_NAME: Record<number, string> = { 3: "Moderador", 4: "Coordinador", 5: "Admin", 6: "Dueño" };

onMounted(async () => {
  await account.restore?.();
  if (!account.token()) { gate.value = "signin"; return; }
  try {
    me.value = await call<Me>("/me");
    gate.value = "ok";
    await nextTick();
    intro();
  } catch (e: any) {
    if (e.status === 401) gate.value = "signin";
    else { gate.value = "denied"; gateMsg.value = e.status === 403 ? "Tu cuenta no tiene permisos de moderación." : e.message; }
  }
});

// El borrador de poderes sobrevive a recargar o cerrar la pestaña
const DRAFT_KEY = "mod-power-draft";
if (import.meta.client) {
  try {
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "{}");
    if (!Object.keys(powerDraft.value).length)
      powerDraft.value = Object.fromEntries(Object.entries(saved).filter(([, v]) => Number.isFinite(v))) as Record<string, number>;
  } catch { /* borrador dañado: se empieza de cero */ }
  watch(powerDraft, (d) => {
    try { localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* sin almacenamiento */ }
  }, { deep: true });
}

// ── Movimiento ───────────────────────────────────────────
const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const shell = ref<HTMLElement | null>(null);
const stage = ref<HTMLElement | null>(null);
const navEls = ref<HTMLElement[]>([]);
const marker = ref<HTMLElement | null>(null);

function moveMarker(instant = false) {
  const i = SECTIONS.findIndex((s) => s.key === active.value);
  const el = navEls.value[i];
  if (!el || !marker.value) return;
  const vertical = window.matchMedia("(min-width: 1024px)").matches;
  const to = vertical
    ? { y: el.offsetTop, x: 0, height: el.offsetHeight, width: 3 }
    : { x: el.offsetLeft, y: el.offsetHeight - 3, width: el.offsetWidth, height: 3 };
  gsap.to(marker.value, { ...to, duration: instant || reduce() ? 0 : 0.55, ease: "expo.out" });
}

function intro() {
  moveMarker(true);
  if (reduce()) return;
  gsap.timeline()
    .from(".mp-brand > *", { y: 24, autoAlpha: 0, duration: 0.7, stagger: 0.08, ease: "power4.out" })
    .from(".mp-nav-item", { x: -18, autoAlpha: 0, duration: 0.5, stagger: 0.06, ease: "power3.out" }, 0.15)
    .from(stage.value, { y: 30, autoAlpha: 0, duration: 0.8, ease: "power4.out" }, 0.25);
}

let switching = false;
async function go(key: SectionKey) {
  if (key === active.value || switching) return;
  switching = true;
  router.replace({ query: { s: key } });
  if (!reduce() && stage.value) await gsap.to(stage.value, { y: -14, autoAlpha: 0, duration: 0.22, ease: "power2.in" });
  active.value = key;
  await nextTick();
  moveMarker();
  if (!reduce() && stage.value) await gsap.fromTo(stage.value, { y: 22, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.5, ease: "power3.out" });
  switching = false;
}

onMounted(() => window.addEventListener("resize", onResize));
onBeforeUnmount(() => window.removeEventListener("resize", onResize));
const onResize = () => moveMarker(true);
</script>

<template>
  <div ref="shell" class="mp min-h-screen bg-night text-white pt-24 md:pt-28 pb-24">
    <!-- Acceso -->
    <div v-if="gate !== 'ok'" class="max-w-md mx-auto px-6 pt-16 text-center">
      <div v-if="gate === 'loading'" class="mp-loader mx-auto" aria-label="Cargando" />
      <template v-else-if="gate === 'signin'">
        <h1 class="font-display font-black italic uppercase text-4xl">Panel mod</h1>
        <p class="mt-4 text-white/60">Entra con tu cuenta de moderador para continuar.</p>
        <NuxtLink to="/entrar?volver=/mod" class="mp-btn mp-btn-primary mt-8 inline-flex">Entrar</NuxtLink>
      </template>
      <template v-else>
        <h1 class="font-display font-black italic uppercase text-4xl">Sin acceso</h1>
        <p class="mt-4 text-white/60">{{ gateMsg }}</p>
        <NuxtLink to="/" class="mp-btn mt-8 inline-flex">Volver al inicio</NuxtLink>
      </template>
    </div>

    <div v-else class="max-w-[1500px] mx-auto px-4 md:px-8 grid lg:grid-cols-[250px_1fr] gap-6 lg:gap-10">
      <!-- Navegación -->
      <aside class="lg:sticky lg:top-28 self-start">
        <div class="mp-brand mb-5 lg:mb-8">
          <h1 class="font-display font-black italic uppercase text-[2.1rem] leading-none tracking-[-0.01em]">Panel mod</h1>
          <p class="mt-2 text-sm text-white/50">
            {{ me?.username }} · {{ ROLE_NAME[me?.role ?? 3] ?? "Moderador" }}
            <span v-if="!me?.can_write" class="block text-[0.8rem] text-white/40 mt-1">{{ me?.can_write_powers ? "Puedes publicar el poder de cartas. Los sobres los guarda un Admin." : "Puedes ver y simular. Guardar lo hace un Admin." }}</span>
          </p>
        </div>
        <nav class="relative flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible -mx-4 px-4 lg:mx-0 lg:px-0 pb-1 mp-scroll" aria-label="Secciones">
          <span ref="marker" class="mp-marker absolute left-0 top-0 bg-aqua rounded-full pointer-events-none" aria-hidden="true" />
          <button
            v-for="s in SECTIONS"
            :key="s.key"
            ref="navEls"
            type="button"
            class="mp-nav-item"
            :class="active === s.key ? 'is-on' : ''"
            :aria-current="active === s.key ? 'page' : undefined"
            @click="go(s.key)"
          >
            <span class="block font-display font-bold text-[1.05rem] leading-tight">{{ s.label }}</span>
            <span class="hidden lg:block text-[0.78rem] text-white/40 mt-0.5">{{ s.hint }}</span>
          </button>
        </nav>
      </aside>

      <!-- Contenido -->
      <main ref="stage" class="min-w-0">
        <ModPacks v-if="active === 'packs'" :can-write="!!me?.can_write" />
        <ModTiers v-else-if="active === 'tiers'" :can-write="!!(me?.can_write_powers ?? me?.can_write)" @simulate="go('sim')" />
        <ModSim v-else-if="active === 'sim'" />
        <ModEconomy v-else />
      </main>
    </div>
  </div>
</template>

<style scoped>
.mp-nav-item {
  @apply relative shrink-0 text-left px-4 py-3 rounded-lg text-white/60 transition-colors duration-300;
}
.mp-nav-item:hover { @apply text-white bg-white/[0.04]; }
.mp-nav-item.is-on { @apply text-white bg-white/[0.06]; }
.mp-nav-item:focus-visible { @apply outline-none ring-2 ring-aqua; }
.mp-scroll { scrollbar-width: none; }
.mp-loader {
  width: 42px; height: 42px; border-radius: 50%;
  border: 3px solid rgba(255,255,255,0.12); border-top-color: #5FE3D2;
  animation: mp-spin 0.9s linear infinite;
}
@keyframes mp-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) { .mp-loader { animation-duration: 3s; } }
</style>
