<script setup lang="ts">
// «¡Pelea pactada!»: aparece a los dos en cuanto se acepta
const emit = defineEmits<{ (e: "dm", id: string): void }>();
const bp = useBuscapelea();
const play = usePlayLink();
const close = () => (bp.matched.value = null);
useBackClose(() => !!bp.matched.value, close);
const rival = computed(() => bp.matched.value && rivalOf(bp.matched.value, bp.account.player.value?.id));
function talk() {
  const id = rival.value!.id;
  close();
  emit("dm", id);
}
</script>

<template>
  <Transition name="bp-fade">
    <div v-if="bp.matched.value" class="bp-matched" role="dialog" aria-modal="true" aria-label="Pelea pactada">
      <h2>¡Pelea pactada!</h2>
      <BpPoster :post="bp.matched.value" enter />
      <p class="max-w-[34ch] text-center text-white/85">
        Abre el juego: te aparecerá el aviso «Pelea pactada» y desafías a {{ rival?.name }} con un toque.
      </p>
      <div class="w-full max-w-sm space-y-2.5">
        <a v-bind="play" class="bp-btn bp-btn-yellow w-full !py-4 !text-xl" @click="close">Abrir el juego</a>
        <button class="bp-btn bp-btn-ghost w-full" @click="talk">Escribir a {{ rival?.name }}</button>
        <button class="w-full py-2 text-white/70 underline" @click="close">Cerrar</button>
      </div>
    </div>
  </Transition>
</template>
