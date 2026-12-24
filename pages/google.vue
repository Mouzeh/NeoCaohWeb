<script setup lang="ts">
// Se abre desde el juego («Entrar con Google»): ?juego=CÓDIGO
usePageSeo({ title: "Entrar al juego con Google — NeoCaoh", description: "Conecta tu cuenta de Google con el juego." });
useHead({ meta: [{ name: "robots", content: "noindex" }, { name: "referrer", content: "no-referrer" }] });

const account = useAccount();
const route = useRoute();
const code = computed(() => String(route.query.juego || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
const step = ref<"loading" | "login" | "confirm" | "done">("loading");
const error = ref("");
const sending = ref(false);
const off = ref(false);

onMounted(async () => {
  await account.restore();
  step.value = account.player.value ? "confirm" : "login";
});
async function confirm() {
  error.value = "";
  sending.value = true;
  try {
    await account.googleGameConfirm(code.value);
    step.value = "done";
  } catch (e: any) {
    if (e.status === 401) {
      account.logout();
      step.value = "login";
    }
    error.value = e.message;
  } finally {
    sending.value = false;
  }
}
function other() {
  account.logout();
  error.value = "";
  step.value = "login";
}
</script>

<template>
  <AuthShell
    big="play"
    :title="['Entra al', 'juego']"
    description="Confirma aquí y el juego se abre solo con tu cuenta."
    :cards="[
      '/frames/cartas/ampharos-neo-genesis-es-1.webp',
      '/frames/cartas/typhlosion-neo-genesis-es-18.webp',
      '/frames/cartas/feraligatr-neo-genesis-es-4.webp',
    ]"
  >
    <template v-if="code.length !== 6">
      <h2 class="auth-title">Falta el código</h2>
      <p class="auth-lead">Abre el juego y toca «Entrar con Google» para llegar aquí con tu código.</p>
      <NuxtLink to="/descargar" class="btn-primary mt-8 inline-flex">Descargar el juego</NuxtLink>
    </template>

    <p v-else-if="step === 'loading'" class="auth-lead" role="status">Cargando…</p>

    <template v-else-if="step === 'login'">
      <h2 class="auth-title">¿Con qué cuenta juegas?</h2>
      <p class="auth-lead">Si es tu primera vez, sólo tendrás que elegir un nombre de entrenador.</p>
      <GoogleSignIn class="mt-8" :divider="false" @done="step = 'confirm'" @unavailable="off = true" />
      <p v-if="off" class="auth-error mt-8" role="alert">
        <AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />No pudimos cargar Google. Revisa tu conexión o el bloqueador de anuncios, o entra en el juego con tu contraseña.
      </p>
    </template>

    <template v-else-if="step === 'confirm'">
      <h2 class="auth-title">¿Es tu juego?</h2>
      <p class="auth-lead">El juego debe mostrar este mismo código:</p>
      <p class="mt-6 rounded-2xl border-2 border-dashed border-aqua/60 bg-white/5 py-5 text-center font-mono text-4xl font-bold tracking-[0.3em] text-aqua">{{ code }}</p>
      <p class="mt-5 text-sm text-white/70">
        Entrarás como <strong class="text-white">{{ account.player.value?.username }}</strong>. Si alguien te mandó este enlace, no confirmes: entraría a tu cuenta.
      </p>
      <p v-if="error" class="auth-error mt-5" role="alert"><AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />{{ error }}</p>
      <button class="btn-primary mt-7 w-full" :disabled="sending" @click="confirm">{{ sending ? "Confirmando…" : "Sí, entrar al juego" }}</button>
      <button class="mt-4 w-full py-1 text-sm text-white/60 underline" @click="other">Usar otra cuenta</button>
    </template>

    <template v-else>
      <h2 class="auth-title">¡Listo!</h2>
      <p class="auth-lead" role="status">Vuelve al juego: en unos segundos entrarás como {{ account.player.value?.username }}. Ya puedes cerrar esta página.</p>
    </template>
  </AuthShell>
</template>
