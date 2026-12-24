<script setup lang="ts">
// Eliminar la cuenta desde /cuenta. Servidor: game/account/DeleteService.js
import type { Deletion } from "~/composables/useAccount";

const account = useAccount();
const state = ref<Deletion | null>(null);
const open = ref(false);
const name = ref("");
const password = ref("");
const error = ref("");
const loading = ref(false);
const nameOk = computed(() => name.value.trim().toLowerCase() === account.player.value?.username.toLowerCase());
const date = computed(() =>
  state.value?.delete_at ? new Date(state.value.delete_at).toLocaleDateString("es-CL", { weekday: "long", day: "numeric", month: "long" }) : "",
);

async function run(path: string, body?: object) {
  error.value = "";
  loading.value = true;
  try {
    state.value = await account.deletion(path, body);
    open.value = false;
    name.value = password.value = "";
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
const remove = (proof: object) => run("", { username: name.value, ...proof });
function byGoogle(credential: string) {
  if (nameOk.value) remove({ credential });
  else error.value = "Escribe primero tu nombre de entrenador.";
}

onMounted(() => run(""));
</script>

<template>
  <div id="eliminar" class="scroll-mt-28 rounded-[28px] border border-white/15 p-7 md:p-8 lg:col-span-2">
    <!-- Ya lo pidió -->
    <div v-if="state?.pending" role="status">
      <h2 class="font-display font-black italic uppercase text-3xl leading-none">Tu cuenta se eliminará el {{ date }}</h2>
      <p class="mt-3 max-w-[640px] text-white/70 leading-relaxed">
        Hasta ese día puedes seguir jugando. Si cambiaste de idea, cancélalo y no se borra nada. Si no fuiste tú, cancélalo y cambia tu contraseña.
      </p>
      <button type="button" class="btn-primary mt-6" :disabled="loading" @click="run('/cancel', {})">{{ loading ? "Cancelando…" : "Conservar mi cuenta" }}</button>
    </div>

    <template v-else>
      <h2 class="font-display font-black italic uppercase text-3xl leading-none">Eliminar cuenta</h2>
      <p class="mt-3 max-w-[640px] text-white/70 leading-relaxed">
        Borra tu cuenta y tus datos para siempre: cartas, mazos, monedas, gemas, progreso, amigos y mensajes. Tienes {{ state?.grace_days ?? 7 }} días para arrepentirte.
      </p>
      <button v-if="!open" type="button" class="btn-outline mt-6" :disabled="!state" @click="open = true">Eliminar mi cuenta</button>

      <form v-else class="mt-6 max-w-[440px] space-y-4" @submit.prevent="remove({ password })">
        <div>
          <label for="del-name" class="auth-label">Escribe tu nombre de entrenador: {{ account.player.value?.username }}</label>
          <input id="del-name" v-model="name" class="auth-field" required autocomplete="off" autocapitalize="off" spellcheck="false" />
        </div>
        <div>
          <label for="del-pw" class="auth-label">Contraseña</label>
          <PasswordInput id="del-pw" v-model="password" required autocomplete="current-password" />
        </div>
        <button type="submit" class="w-full rounded-full bg-[#ff5a6e] px-6 py-3.5 font-display font-bold uppercase tracking-[0.06em] text-night disabled:opacity-40" :disabled="loading || !nameOk || !password">
          {{ loading ? "Un momento…" : "Eliminar mi cuenta" }}
        </button>
        <template v-if="state?.google">
          <p class="text-sm text-white/60">¿Entras con Google? No necesitas contraseña, confirma con tu cuenta:</p>
          <GoogleSignIn verify :divider="false" @credential="byGoogle" />
        </template>
        <button type="button" class="w-full py-1 text-sm text-white/60 underline" @click="open = false">No eliminar</button>
      </form>
    </template>
    <p v-if="error" class="auth-error mt-4 max-w-[440px]" role="alert"><AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />{{ error }}</p>
  </div>
</template>
