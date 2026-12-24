<script setup lang="ts">
import "~/assets/css/buscapelea.css";

definePageMeta({ layout: false });
useBpHead("Entrar — Buscapelea");

const account = useAccount();
const route = useRoute();

// Al entrar vuelve a la app con los mismos parámetros (p. ej. ?post=12 de una notificación)
const back = () => navigateTo({ path: "/buscapelea", query: route.query }, { replace: true });

const mode = ref<"login" | "register" | "code">("login");
const username = ref("");
const email = ref("");
const password = ref("");
const code = ref("");
const error = ref("");
const info = ref("");
const loading = ref(false);

onMounted(async () => {
  await account.restore();
  if (account.player.value) back();
});

async function run(fn: () => Promise<unknown>) {
  error.value = "";
  info.value = "";
  loading.value = true;
  try {
    await fn();
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}

const login = () =>
  run(async () => {
    await account.login(username.value, password.value);
    back();
  });
const register = () =>
  run(async () => {
    await account.register(username.value, email.value, password.value);
    mode.value = "code";
    info.value = `Te enviamos un código a ${email.value}`;
  });
const verify = () =>
  run(async () => {
    await account.verifyEmail(email.value, code.value);
    back();
  });
const resend = () =>
  run(async () => {
    await account.resendCode(email.value);
    info.value = "Código reenviado";
  });
</script>

<template>
  <div class="bp-app">
    <main class="bp-main flex flex-col items-center justify-center px-6 py-10">
      <img src="/buscapelea/icons/icon-512.png" alt="Buscapelea" width="132" height="132" class="bp-logo-hero" />
      <h1 class="mt-5 text-center font-display text-[2.8rem] font-black italic leading-none">Buscapelea</h1>
      <p class="mt-2 text-center text-[0.95rem] text-white/70">
        Organiza tus peleas de NEOTCG sin abrir el juego. Te avisamos al celular cuando alguien quiera jugar.
      </p>

      <div class="mt-8 w-full max-w-sm">
        <div v-if="mode !== 'code'" class="mb-5 grid grid-cols-2 gap-1 rounded-full bg-white/5 p-1">
          <button class="bp-seg" :class="{ on: mode === 'login' }" @click="mode = 'login'; error = ''">Entrar</button>
          <button class="bp-seg" :class="{ on: mode === 'register' }" @click="mode = 'register'; error = ''">Crear cuenta</button>
        </div>

        <GoogleSignIn v-if="mode !== 'code'" class="mb-5" :text="mode === 'login' ? 'signin_with' : 'signup_with'" @done="back" />

        <form v-if="mode === 'login'" class="space-y-3" @submit.prevent="login">
          <input v-model="username" class="bp-input" autocomplete="username" placeholder="Usuario" required />
          <input v-model="password" type="password" class="bp-input" autocomplete="current-password" placeholder="Contraseña" required />
          <button class="bp-btn bp-btn-yellow w-full py-4 text-lg" :disabled="loading">{{ loading ? "Entrando…" : "Entrar" }}</button>
          <p class="text-center text-sm text-white/50">
            Usa tu cuenta del juego.
            <NuxtLink to="/entrar?volver=/buscapelea" class="underline">¿Olvidaste la contraseña?</NuxtLink>
          </p>
        </form>

        <form v-else-if="mode === 'register'" class="space-y-3" @submit.prevent="register">
          <input v-model="username" class="bp-input" autocomplete="username" placeholder="Nombre de usuario" minlength="3" maxlength="20" required />
          <input v-model="email" type="email" class="bp-input" autocomplete="email" placeholder="Correo" required />
          <input v-model="password" type="password" class="bp-input" autocomplete="new-password" placeholder="Contraseña" minlength="6" required />
          <button class="bp-btn bp-btn-yellow w-full py-4 text-lg" :disabled="loading">{{ loading ? "Enviando…" : "Crear cuenta" }}</button>
          <p class="text-center text-sm text-white/50">Tu cuenta sirve también para jugar NEOTCG en PC, Android, iPhone y web.</p>
        </form>

        <form v-else class="space-y-3" @submit.prevent="verify">
          <input v-model="code" inputmode="numeric" autocomplete="one-time-code" class="bp-input text-center font-mono text-2xl tracking-[0.4em]" placeholder="Código" required />
          <button class="bp-btn bp-btn-yellow w-full py-4 text-lg" :disabled="loading">{{ loading ? "Verificando…" : "Confirmar" }}</button>
          <div class="flex justify-between text-sm text-white/60">
            <button type="button" class="underline" @click="mode = 'register'">Cambiar correo</button>
            <button type="button" class="underline" :disabled="loading" @click="resend">Reenviar código</button>
          </div>
        </form>

        <p v-if="error" class="mt-4 rounded-xl bg-[#FF4F6D]/15 px-4 py-3 text-sm text-[#FF9AAE]" role="alert">{{ error }}</p>
        <p v-if="info" class="mt-4 rounded-xl bg-[#5BF08A]/10 px-4 py-3 text-sm text-[#9BF7B8]">{{ info }}</p>
      </div>
    </main>
  </div>
</template>
