<script setup lang="ts">
// Botón oficial de Google. Si la persona es nueva, pide su nombre de entrenador aquí mismo.
// No se muestra nada mientras el servidor no tenga configurado Google.
const props = withDefaults(defineProps<{ text?: "signin_with" | "signup_with" | "continue_with"; divider?: boolean; verify?: boolean }>(), {
  text: "continue_with",
  divider: true,
  verify: false, // sólo confirma quién es: entrega la credencial en vez de iniciar sesión
});
const emit = defineEmits<{ (e: "done"): void; (e: "unavailable"): void; (e: "credential", credential: string): void }>();

const account = useAccount();
const uid = useId();
const holder = ref<HTMLElement | null>(null);
const enabled = ref(false);
const signup = ref<{ signup_token: string; email: string } | null>(null);
const username = ref("");
const referral = ref("");
const error = ref("");
const loading = ref(false);
let clientId = "";

function loadScript() {
  const w = window as any;
  if (w.google?.accounts?.id) return Promise.resolve();
  w.__gsi ??= new Promise<void>((ok, fail) => {
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client?hl=es";
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => {
      w.__gsi = undefined;
      fail(new Error("gsi"));
    };
    document.head.appendChild(s);
  });
  return w.__gsi as Promise<void>;
}

function draw() {
  if (!holder.value) return;
  const id = (window as any).google.accounts.id;
  id.initialize({ client_id: clientId, callback: onCredential, ux_mode: "popup", use_fedcm_for_button: true });
  holder.value.replaceChildren();
  id.renderButton(holder.value, {
    theme: "filled_blue", size: "large", shape: "pill", text: props.text, locale: "es",
    width: Math.min(400, Math.max(220, Math.floor(holder.value.clientWidth))),
  });
}

async function run(fn: () => Promise<void>) {
  error.value = "";
  loading.value = true;
  try {
    await fn();
  } catch (e: any) {
    error.value = e.message;
  } finally {
    loading.value = false;
  }
}
const onCredential = (r: { credential: string }) =>
  run(async () => {
    if (props.verify) return emit("credential", r.credential);
    const fresh = await account.google(r.credential);
    if (fresh) signup.value = fresh;
    else emit("done");
  });
const submitName = () =>
  run(async () => {
    await account.googleSignup(signup.value!.signup_token, username.value, referral.value);
    emit("done");
  });
async function cancel() {
  signup.value = null;
  error.value = "";
  await nextTick();
  draw();
}

onMounted(async () => {
  try {
    const c = await account.googleConfig();
    if (!c.enabled || !c.client_id) throw new Error("off");
    clientId = c.client_id;
    await loadScript();
    enabled.value = true;
    await nextTick();
    draw();
  } catch {
    enabled.value = false;
    emit("unavailable");
  }
});
watch(() => props.text, () => enabled.value && !signup.value && draw());
</script>

<template>
  <div v-if="enabled">
    <template v-if="!signup">
      <div ref="holder" class="flex min-h-[44px] justify-center" style="color-scheme: light" />
      <p v-if="error" class="auth-error mt-4" role="alert"><AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />{{ error }}</p>
      <p v-if="divider" class="mt-6 flex items-center gap-4 text-xs text-white/45">
        <span class="h-px flex-1 bg-white/15" />o con tu nombre de entrenador<span class="h-px flex-1 bg-white/15" />
      </p>
    </template>

    <form v-else class="space-y-4 rounded-2xl border border-aqua/40 bg-white/5 p-5" @submit.prevent="submitName">
      <div>
        <p class="font-display text-2xl font-extrabold uppercase leading-none">Elige tu nombre</p>
        <p class="mt-2 text-sm text-white/65">Así te verán los demás en el juego. Entrarás con {{ signup.email }}.</p>
      </div>
      <div>
        <label :for="uid + 'n'" class="auth-label">Nombre de entrenador</label>
        <input :id="uid + 'n'" v-model="username" class="auth-field" required minlength="3" maxlength="20" autocomplete="username" autofocus placeholder="AshKetchum" />
      </div>
      <div>
        <label :for="uid + 'r'" class="auth-label">Código de referido (opcional)</label>
        <input :id="uid + 'r'" v-model="referral" class="auth-field" maxlength="40" autocomplete="off" placeholder="Quién te invitó" />
      </div>
      <p v-if="error" class="auth-error" role="alert"><AppIcon name="alert" class="w-4 h-4 mt-0.5 shrink-0" />{{ error }}</p>
      <p class="text-xs text-white/50">Al crear tu cuenta aceptas los <NuxtLink to="/terminos" class="underline">términos</NuxtLink> y la <NuxtLink to="/privacidad" class="underline">política de privacidad</NuxtLink>.</p>
      <button type="submit" class="btn-primary w-full" :disabled="loading">{{ loading ? "Creando…" : "Crear cuenta" }}</button>
      <button type="button" class="w-full py-1 text-sm text-white/60 underline" @click="cancel">Usar otra cuenta de Google</button>
    </form>
  </div>
</template>
