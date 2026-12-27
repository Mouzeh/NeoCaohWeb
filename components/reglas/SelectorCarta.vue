<script setup lang="ts">
import { imagenCarta, logoEdicion, plano, type GuiaDatos } from "~/composables/useReglas";
import { REGLAS_TXT } from "~/data/reglas-textos";

const props = defineProps<{ lang: "es" | "en"; datos: GuiaDatos; actual?: string }>();
const emit = defineEmits<{ elegir: [slug: string] }>();
const t = REGLAS_TXT[props.lang];

const dlg = ref<HTMLDialogElement | null>(null);
const campo = ref<HTMLInputElement | null>(null);
const montado = ref(false); // las 380 miniaturas sólo se crean al abrir
const texto = ref("");
const tipo = ref<"" | "P" | "T" | "E">("");
const TIPOS = [["", t.todas], ["P", t.pokemon], ["T", t.entrenadores], ["E", t.energias]] as const;

const edicion = ref("");
// Siempre agrupadas por edición: una carta con el mismo nombre en dos sets son dos cartas
const grupos = computed(() => {
  const w = plano(texto.value.trim());
  const todas = Object.entries(props.datos.cartas).filter(([, c]) => (!tipo.value || c.k === tipo.value) && plano(c.n).includes(w));
  return props.datos.ediciones
    .filter((e) => !edicion.value || e.id === edicion.value)
    .map((e) => ({ ...e, cartas: todas.filter(([, c]) => c.set === e.id) }))
    .filter((e) => e.cartas.length);
});

function abrir() {
  montado.value = true;
  dlg.value?.showModal();
  document.documentElement.style.overflow = "hidden";
  // En pantallas táctiles no se abre el teclado encima de las cartas
  if (window.matchMedia("(pointer: fine)").matches) nextTick(() => campo.value?.focus());
}
const cerrar = () => dlg.value?.close();
function alCerrar() {
  document.documentElement.style.overflow = "";
  texto.value = "";
}
function elegir(slug: string) {
  cerrar();
  emit("elegir", slug);
}
onBeforeUnmount(alCerrar);
defineExpose({ abrir });
</script>

<template>
  <dialog ref="dlg" class="selector" :aria-label="t.elegirCarta" @close="alCerrar" @click="$event.target === dlg && cerrar()">
    <div class="selector-caja">
      <header class="p-4 sm:p-6 pb-3 sm:pb-4 space-y-3 border-b border-white/10">
        <div class="flex items-center gap-3">
          <label class="relative flex-1 min-w-0">
            <span class="sr-only">{{ t.filtroCarta }}</span>
            <AppIcon name="search" class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-white/50" />
            <input ref="campo" v-model="texto" type="search" class="auth-field !pl-12" :placeholder="t.filtroCarta" autocomplete="off" />
          </label>
          <button type="button" class="cerrar" :aria-label="t.cerrar" @click="cerrar"><AppIcon name="plus" class="w-5 h-5 rotate-45" /></button>
        </div>
        <div class="flex gap-2 overflow-x-auto [scrollbar-width:none]">
          <label class="relative flex-none">
            <span class="sr-only">{{ t.edicion }}</span>
            <select v-model="edicion" class="tipo appearance-none !pr-9">
              <option value="">{{ t.todasEd }}</option>
              <option v-for="e in datos.ediciones" :key="e.id" :value="e.id">{{ e.n }}</option>
            </select>
            <span class="flecha" aria-hidden="true" />
          </label>
          <button v-for="[k, n] in TIPOS" :key="k" type="button" class="tipo" :aria-pressed="tipo === k" @click="tipo = k">{{ n }}</button>
        </div>
      </header>
      <div class="selector-lista">
        <template v-if="montado && grupos.length">
        <section v-for="g in grupos" :key="g.id" class="mb-9">
        <h3 class="mb-4 flex items-center gap-4 font-display font-extrabold text-2xl"><img :src="logoEdicion(g.id)" alt="" class="h-11 w-auto rounded-lg bg-white px-2 py-1" loading="lazy" /> {{ g.n }}</h3>
        <ul class="grid grid-cols-3 min-[480px]:grid-cols-4 md:grid-cols-6 gap-3 sm:gap-4 list-none">
          <li v-for="[slug, c] in g.cartas" :key="slug">
            <button type="button" class="mini" :aria-current="slug === actual || undefined" @click="elegir(slug)">
              <img :src="imagenCarta(c.id)" alt="" width="320" height="446" loading="lazy" decoding="async" />
              <span class="block mt-2 text-sm leading-tight">{{ c.n }}</span>
              <span v-if="c.v" class="block text-xs text-white/80 mt-0.5">{{ c.v }}</span>
              <span class="block text-xs text-white/55 mt-0.5">{{ t.nReglas(c.q) }}</span>
            </button>
          </li>
        </ul>
        </section>
        </template>
        <p v-else-if="montado" class="py-16 text-center text-white/65 max-w-[40ch] mx-auto">{{ t.sinCartas }}</p>
      </div>
    </div>
  </dialog>
</template>

<style scoped>
.selector { padding: 0; border: 0; background: transparent; color: #fff; width: 100%; max-width: 100%; max-height: 100dvh; margin: auto 0 0; }
.selector::backdrop { background: rgba(16, 13, 38, 0.8); }
.selector-caja { display: flex; flex-direction: column; height: 88dvh; background: var(--ink2); border-radius: 20px 20px 0 0; overflow: hidden; }
.selector-lista { flex: 1; overflow-y: auto; overscroll-behavior: contain; padding: 1rem 1rem calc(1.5rem + env(safe-area-inset-bottom)); }
.cerrar { flex: none; width: 48px; height: 48px; display: grid; place-items: center; border-radius: 99px; background: rgba(255, 255, 255, 0.08); }
.cerrar:hover { background: rgba(255, 255, 255, 0.16); }
.tipo { flex: none; min-height: 44px; padding: 0 1rem; border-radius: 99px; color: rgba(255, 255, 255, 0.75); background: rgba(255, 255, 255, 0.06); }
.tipo[aria-pressed="true"] { background: var(--aqua); color: var(--night); font-weight: 500; }
.flecha { position: absolute; right: 16px; top: 16px; width: 8px; height: 8px; border: solid #fff; border-width: 0 2px 2px 0; transform: rotate(45deg); pointer-events: none; }
.mini { display: block; width: 100%; text-align: left; border-radius: 8px; }
.mini img { width: 100%; height: auto; border-radius: 6px; background: var(--panel); transition: transform 0.2s var(--ease-out); }
.mini:hover img { transform: translateY(-3px); }
.mini[aria-current] img { outline: 3px solid var(--aqua); outline-offset: 2px; }
.mini:focus-visible, .tipo:focus-visible, .cerrar:focus-visible { outline: 2px solid var(--aqua); outline-offset: 2px; }
@media (min-width: 768px) {
  .selector { width: min(980px, 92vw); margin: auto; }
  .selector-caja { height: min(760px, 86dvh); border-radius: 20px; }
  .selector-lista { padding: 1.5rem; }
}
@media (prefers-reduced-motion: no-preference) {
  .selector[open] { animation: subir 0.28s var(--ease-out); }
  @keyframes subir { from { transform: translateY(28px); opacity: 0; } }
}
</style>
