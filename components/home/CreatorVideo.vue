<script setup lang="ts">
// Video de la comunidad: agradecimiento al canal que nos dedicó un video.
// El reproductor de YouTube solo se carga al pulsar play (no frena el Home ni deja cookies antes).
// Para destacar otro video basta con cambiar estos datos y la portada en /public/videos.
const VIDEO = {
  id: "CiPlQe-KtZk",
  title: "¡Este Pokémon TCG GRATIS me ha ENGANCHADO! | NeoTCG",
  cover: "/videos/mefisto-dango-CiPlQe-KtZk.jpg",
  channel: "Mefisto Dango",
  channelUrl: "https://www.youtube.com/@mefistodango",
};

const playing = ref(false);
const player = ref<HTMLIFrameElement | null>(null);

async function play() {
  playing.value = true;
  await nextTick();
  player.value?.focus();
}
</script>

<template>
  <section class="relative bg-night px-6 pb-24 text-white md:px-[6vw]" aria-labelledby="creator-video-title">
    <div class="mx-auto grid max-w-[1300px] overflow-hidden rounded-[26px] bg-panel lg:grid-cols-[1.35fr_1fr]">
      <div class="relative aspect-video self-center bg-black">
        <iframe
          v-if="playing"
          ref="player"
          :src="`https://www.youtube-nocookie.com/embed/${VIDEO.id}?autoplay=1&rel=0`"
          :title="VIDEO.title"
          class="absolute inset-0 h-full w-full"
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          referrerpolicy="strict-origin-when-cross-origin"
          allowfullscreen
        />
        <button
          v-else
          type="button"
          class="group absolute inset-0 h-full w-full overflow-hidden focus:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-aqua"
          :aria-label="`Reproducir el video de ${VIDEO.channel}: ${VIDEO.title}`"
          @click="play"
        >
          <img
            :src="VIDEO.cover"
            alt=""
            width="1280"
            height="720"
            loading="lazy"
            decoding="async"
            class="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
          />
          <span
            class="absolute bottom-4 left-4 grid h-14 w-14 place-items-center rounded-full bg-aqua text-night shadow-xl transition-colors group-hover:bg-white md:bottom-6 md:left-6 md:h-[72px] md:w-[72px]"
          >
            <AppIcon name="play" class="h-6 w-6 md:h-8 md:w-8" />
          </span>
        </button>
      </div>

      <div class="flex flex-col justify-center p-6 md:p-10">
        <h2
          id="creator-video-title"
          class="font-display text-[2.4rem] font-black uppercase italic leading-[0.95] md:text-[3.2rem]"
        >
          ¡Gracias, {{ VIDEO.channel }}!
        </h2>
        <p class="mt-4 text-[1.02rem] leading-relaxed text-white/75">
          Probó NEOTCG y le dedicó un video en su canal. Míralo, déjale un like y suscríbete:
          así apoyas a quienes hacen crecer esta comunidad.
        </p>
        <div class="mt-7 flex flex-wrap gap-3">
          <a :href="`${VIDEO.channelUrl}?sub_confirmation=1`" target="_blank" rel="noopener" class="btn-primary">
            Suscribirme al canal
          </a>
          <a :href="`https://www.youtube.com/watch?v=${VIDEO.id}`" target="_blank" rel="noopener" class="btn-outline">
            Ver en YouTube
          </a>
        </div>
      </div>
    </div>
  </section>
</template>
