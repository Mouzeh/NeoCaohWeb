<script setup lang="ts">
// Portada de una nota: su imagen o, si no tiene, una tipográfica con los colores del sitio.
// Las noticias de Pokémon usan esta última: no copiamos el arte oficial.
const props = defineProps<{
  title: string;
  image?: string;
  cover?: { word: string; tone?: string; art?: string | string[] };
  topic?: string;
  eager?: boolean;
}>();

const TONES: Record<string, string> = {
  indigo: "radial-gradient(120% 120% at 85% 0%, #7A68F2 0%, #5541D4 45%, #2C2180 100%)",
  aqua: "radial-gradient(120% 120% at 85% 0%, #5FE3D2 0%, #2a8f9c 45%, #1b2a66 100%)",
  scarlet: "radial-gradient(120% 120% at 85% 0%, #ff7a66 0%, #c32f5b 45%, #3a1450 100%)",
  gold: "radial-gradient(120% 120% at 85% 0%, #ffd66b 0%, #c9772c 45%, #43195a 100%)",
  sea: "radial-gradient(120% 120% at 85% 0%, #8fd8ff 0%, #2f73c9 45%, #1a1f66 100%)",
};
const BY_TOPIC: Record<string, string> = { tcg: "scarlet", juegos: "sea", top: "gold", guias: "indigo", comunidad: "aqua", neotcg: "indigo" };
const background = computed(() => TONES[props.cover?.tone ?? BY_TOPIC[props.topic ?? ""] ?? "indigo"] ?? TONES.indigo);
// Una carta, o dos en abanico
const arts = computed(() => [props.cover?.art ?? []].flat());
const word = computed(() => props.cover?.word ?? "news");
// Tamaño: que quepa la palabra más larga a lo ancho y todas las líneas a lo alto
const size = computed(() => {
  if (/^\d+$/.test(word.value)) return "min(24cqw, 60cqh)";
  const words = word.value.split(" ");
  const longest = Math.max(4, ...words.map((w) => w.length));
  let lines = 1;
  let used = 0;
  for (const w of words) {
    if (used && used + 1 + w.length > longest) { lines++; used = w.length; }
    else used += (used ? 1 : 0) + w.length;
  }
  return `min(${Math.min([26, 26, 17][arts.value.length], [160, 100, 74][arts.value.length] / longest)}cqw, ${Math.round(82 / lines / 0.82)}cqh)`;
});
</script>

<template>
  <div class="cover relative overflow-hidden" :style="{ background }">
    <img
      v-if="image"
      :src="image"
      :alt="title"
      class="absolute inset-0 w-full h-full transition-transform duration-700 group-hover:scale-[1.05]"
      :class="image.startsWith('/frames') || image.startsWith('/buscapelea') ? 'object-contain p-6' : 'object-cover'"
      :loading="eager ? 'eager' : 'lazy'"
      decoding="async"
      referrerpolicy="no-referrer"
    />
    <template v-else>
      <span class="fade stripes absolute inset-0 text-white/[0.08]" aria-hidden="true" />
      <span class="glow absolute inset-0" aria-hidden="true" />
      <img
        v-for="(src, i) in arts"
        :key="src"
        :src="src"
        alt=""
        class="absolute top-1/2 h-[76%] w-auto -translate-y-1/2 transition-transform duration-700 group-hover:scale-[1.04]"
        :class="[src.includes('/pack-') ? 'drop-shadow-[0_2cqw_3cqw_rgba(16,13,38,0.7)]' : 'rounded-[2cqw] shadow-[0_3cqw_6cqw_-1cqw_rgba(16,13,38,0.8)]', arts.length === 1 ? 'right-[7%] rotate-6 group-hover:rotate-3' : i === 0 ? 'right-[21%] -rotate-[8deg] group-hover:-rotate-[12deg]' : 'right-[5%] rotate-[8deg] group-hover:rotate-[12deg]']"
        :loading="eager ? 'eager' : 'lazy'"
        decoding="async"
      />
      <span
        class="absolute left-[6%] bottom-[8%] font-display font-black italic uppercase leading-[0.82] text-white transition-transform duration-700 group-hover:translate-x-1"
        :class="['max-w-[88%]', 'max-w-[56%]', 'max-w-[46%]'][arts.length]"
        :style="{ fontSize: size }"
        aria-hidden="true"
        >{{ word }}</span
      >
    </template>
  </div>
</template>

<style scoped>
.cover {
  container-type: size;
}
/* Franjas que se desvanecen y luz suave detrás de la carta */
.fade {
  -webkit-mask-image: linear-gradient(100deg, #000, transparent 55%);
  mask-image: linear-gradient(100deg, #000, transparent 55%);
}
.glow {
  background: radial-gradient(45% 70% at 76% 50%, rgba(255, 255, 255, 0.28), transparent);
}
</style>
