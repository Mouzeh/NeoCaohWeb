<script setup lang="ts">
// Un dibujo y un color por tipo de duda, para reconocerlos de un vistazo.
const props = defineProps<{ id: string }>();
const COLOR: Record<string, string> = {
  estados: "#c58bff", dano: "#ff7b72", energia: "#ffd43b", evolucion: "#7ee081", cambio: "#5fe3d2", ko: "#ff9d5c",
  bebes: "#ff9ecb", monedas: "#ffc24b", copiar: "#9db4ff", poderes: "#ff6b8b", entrenadores: "#8fd0ff", ataques: "#ff8a4c",
  generales: "#c9c4f2", unown: "#b9b4d8", equipos: "#79d9a6", erratas: "#ffb37a", chile: "#ff7b72",
};
const color = computed(() => COLOR[props.id] ?? "#fff");
</script>

<template>
  <span class="icono" :style="{ '--c': color }" aria-hidden="true">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <!-- espiral de confusión -->
      <path v-if="id === 'estados'" d="M12 12a1.6 1.6 0 0 1 3 .8c0 2.3-2 3.7-4 3.7-2.900 0-5-2.200-5-5C6 8 9 5.500 12.500 5.500c4 0 6.500 3 6.500 6.500 0 3.500-2 6.500-5 8" />
      <!-- impacto -->
      <path v-else-if="id === 'dano'" d="m12 2.500 2.300 5.200 5.400-2-2 5.400 4 3.400-5.200 1 .6 5.500-4.600-3-3.700 4.200-.8-5.400-5.500.4 3.300-4.400L2.800 8.500l5.500-.4z" />
      <path v-else-if="id === 'energia'" d="M13.500 2.500 5 13.500h6l-1 8 8.500-11.500h-6z" />
      <path v-else-if="id === 'evolucion'" d="m5 12 7-7 7 7M5 19.500l7-7 7 7" />
      <path v-else-if="id === 'cambio'" d="M4 8.500h14.500M14.500 4.500l4 4-4 4M20 15.500H5.500M9.500 11.500l-4 4 4 4" />
      <!-- ojos en cruz -->
      <template v-else-if="id === 'ko'"><circle cx="12" cy="12" r="9" /><path d="m7.500 8.500 3 3m0-3-3 3M13.500 8.500l3 3m0-3-3 3M9 16.500h6" /></template>
      <!-- huevo -->
      <template v-else-if="id === 'bebes'"><path d="M12 3c3.500 0 6.500 5.300 6.500 10a6.500 6.500 0 0 1-13 0C5.500 8.300 8.500 3 12 3z" /><path d="m5.800 12.500 3 2 3-2.500 3 2.500 3.500-2" /></template>
      <template v-else-if="id === 'monedas'"><circle cx="12" cy="12" r="9" /><path d="M3 12h6m6 0h6" /><circle cx="12" cy="12" r="3" /></template>
      <template v-else-if="id === 'copiar'"><rect x="9" y="8" width="11" height="13" rx="2" /><path d="M15 4.500V4a1.500 1.500 0 0 0-1.500-1.500h-8A1.500 1.500 0 0 0 4 4v10.500A1.500 1.500 0 0 0 5.500 16" /></template>
      <template v-else-if="id === 'poderes'"><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><path d="m12 8.800 1 2.200 2.200 1-2.200 1-1 2.200-1-2.200-2.200-1 2.200-1z" fill="currentColor" /></template>
      <template v-else-if="id === 'entrenadores'"><path d="M4.500 14a7.500 7.500 0 0 1 15 0z" /><path d="M12 14h9.500c0 2-2 3.500-5 3.500-4.500 0-8-1-12-3.500" /></template>
      <path v-else-if="id === 'ataques'" d="M6 3.500c-1 6 0 11 2.500 17M12 3c-1 6.500 0 12 2 18M18 3.500c-1 6-.5 11 1 16" />
      <path v-else-if="id === 'generales'" d="M12 6c-2-1.500-5-2-8.500-1.500v14C7 18 10 18.500 12 20c2-1.500 5-2 8.500-1.500v-14C17 4 14 4.500 12 6zM12 6v14" />
      <template v-else-if="id === 'unown'"><circle cx="12" cy="8.500" r="5.500" /><circle cx="12" cy="8.500" r="1.500" fill="currentColor" /><path d="M12 14v3.500M12 21v.01" /></template>
      <template v-else-if="id === 'equipos'"><circle cx="8.500" cy="8" r="3.500" /><path d="M2 20c.5-3.700 3-5.500 6.500-5.500S14.500 16.300 15 20M15.500 4.800a3.500 3.500 0 0 1 0 6.400M18 14.800c2.200.8 3.500 2.600 4 5.200" /></template>
      <path v-else-if="id === 'erratas'" d="M4 20h4L19.500 8.500l-4-4L4 16zM13 7l4 4M13 20h7" />
      <path v-else d="M5 21.500V3.500h14.500l-3.500 5 3.500 5H5" />
    </svg>
  </span>
</template>

<style scoped>
.icono { flex: none; width: 34px; height: 34px; display: grid; place-items: center; border-radius: 10px; color: var(--c); background: color-mix(in srgb, var(--c) 16%, transparent); transition: background-color 0.2s, color 0.2s; }
.icono svg { width: 20px; height: 20px; }
</style>
