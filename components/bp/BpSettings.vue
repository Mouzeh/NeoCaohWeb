<script setup lang="ts">
import type { Prefs } from "~/composables/useBuscapelea";

const props = defineProps<{ canInstall: boolean }>();
const emit = defineEmits<{ (e: "install"): void; (e: "logout"): void }>();
const bp = useBuscapelea();

const push = ref<"unsupported" | "denied" | "on" | "off" | "...">("...");
const prefs = ref<Prefs | null>(null);
const working = ref(false);

onMounted(async () => {
  push.value = await bp.pushState().catch(() => "unsupported" as const);
  prefs.value = await bp.getPrefs().catch(() => null);
});

async function togglePush() {
  working.value = true;
  try {
    if (push.value === "on") {
      await bp.disablePush();
      bp.notify("Notificaciones desactivadas en este aparato");
    } else {
      await bp.enablePush();
      await bp.testPush();
      bp.notify("¡Listo! Te mandamos una notificación de prueba.");
    }
  } catch (e: any) {
    bp.notify(e.message, true);
  } finally {
    push.value = await bp.pushState().catch(() => "unsupported" as const);
    working.value = false;
  }
}

const KINDS: { key: keyof Prefs; label: string; hint: string }[] = [
  { key: "new_posts", label: "Alguien busca pelea", hint: "Cada búsqueda nueva. A quienes sigues, siempre" },
  { key: "challenge", label: "Me retaron", hint: "Un jugador te reta directamente a ti" },
  { key: "accepted", label: "Respuestas a mis peleas", hint: "Cuando aceptan, rechazan o tu rival entra al juego" },
  { key: "reminder", label: "Recordatorio de pelea", hint: "10 minutos antes de una pelea con hora" },
  { key: "dm", label: "Mensajes privados", hint: "Si no estás dentro del juego" },
  { key: "mention", label: "Menciones en el chat", hint: "Cuando alguien escribe @tunombre" },
  { key: "tourney", label: "Torneos", hint: "Ronda armada, rival que te espera, chat de mesa" },
];
async function save(p: Partial<Prefs>) {
  try {
    prefs.value = await bp.setPrefs(p);
  } catch (e: any) {
    bp.notify(e.message, true);
  }
}
const tz = () => Intl.DateTimeFormat().resolvedOptions().timeZone;
const quiet = (from: number | null, to: number | null) => save({ quiet_from: from, quiet_to: to, tz: tz() } as Partial<Prefs>);
const HOURS = Array.from({ length: 24 }, (_, h) => h);
const hour = (e: Event) => Number((e.target as HTMLSelectElement).value);
function toggleFormat(id: string) {
  if (!prefs.value) return;
  const all = bp.board.value.formats.map((f) => f.id);
  let cur = prefs.value.formats.length ? [...prefs.value.formats] : [...all];
  cur = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  save({ formats: cur.length === all.length ? [] : cur });
}
const formatOn = (id: string) => !prefs.value?.formats.length || prefs.value.formats.includes(id);
</script>

<template>
  <div class="space-y-6 px-4 pb-28 pt-4">
    <!-- Cuenta -->
    <section class="bp-card flex items-center gap-3">
      <button aria-label="Ver mi ficha" @click="bp.playerOpen.value = bp.account.player.value?.id || null"><BpAvatar :id="bp.account.player.value?.avatar_id" :size="56" ring="var(--bp-blue)" /></button>
      <div class="min-w-0 flex-1">
        <p class="truncate font-display text-2xl font-extrabold leading-none">{{ bp.account.player.value?.username }}</p>
        <p class="mt-1 text-sm text-white/60">La misma cuenta del juego</p>
      </div>
      <button class="bp-icon-btn" aria-label="Cerrar sesión" @click="emit('logout')"><BpIcon name="logout" /></button>
    </section>

    <!-- Notificaciones -->
    <section class="bp-card">
      <div class="flex items-center gap-3">
        <span class="bp-cta-icon !h-11 !w-11"><BpIcon name="bell" /></span>
        <div class="flex-1">
          <p class="font-display text-xl font-extrabold">Notificaciones</p>
          <p class="text-sm text-white/60">
            <template v-if="push === 'on'">Activas en este aparato</template>
            <template v-else-if="push === 'denied'">Bloqueadas: actívalas en los ajustes del navegador</template>
            <template v-else-if="push === 'unsupported'">
              {{ bp.isIos() && !bp.isStandalone() ? "En iPhone primero instala la app (abajo)" : "No disponibles en este navegador" }}
            </template>
            <template v-else>Desactivadas</template>
          </p>
        </div>
      </div>
      <button v-if="push !== 'unsupported' && push !== 'denied'" class="bp-btn mt-4 w-full"
              :class="push === 'on' ? 'bp-btn-ghost' : 'bp-btn-yellow'" :disabled="working || push === '...'" @click="togglePush">
        {{ working ? "…" : push === "on" ? "Desactivar" : "Activar notificaciones" }}
      </button>
      <button v-if="push === 'on'" class="mt-2 w-full py-2 text-sm text-white/60 underline" @click="bp.testPush()">Enviar una de prueba</button>

      <div v-if="prefs" class="mt-5 divide-y divide-white/10">
        <label v-for="k in KINDS" :key="k.key" class="flex items-center gap-3 py-3">
          <span class="flex-1">
            <span class="block font-semibold">{{ k.label }}</span>
            <span class="block text-xs text-white/50">{{ k.hint }}</span>
          </span>
          <input type="checkbox" class="bp-switch" :checked="!!prefs[k.key]" @change="save({ [k.key]: ($event.target as HTMLInputElement).checked })" />
        </label>
      </div>
      <div v-if="prefs && prefs.new_posts" class="mt-3">
        <p class="bp-label">Avisarme de búsquedas en</p>
        <div class="flex flex-wrap gap-2">
          <button v-for="f in bp.board.value.formats" :key="f.id" class="bp-pill" :class="{ on: formatOn(f.id) }" @click="toggleFormat(f.id)">
            {{ f.name }}
          </button>
        </div>
      </div>
    </section>

    <!-- Horas de silencio -->
    <section v-if="prefs && 'challenge' in prefs" class="bp-card">
      <label class="flex items-center gap-3">
        <span class="flex-1">
          <span class="block font-display text-xl font-extrabold">Horas de silencio</span>
          <span class="block text-sm text-white/65">Sólo te avisamos de tus peleas pactadas y torneos</span>
        </span>
        <input type="checkbox" class="bp-switch" :checked="prefs.quiet_from !== null" @change="($event.target as HTMLInputElement).checked ? quiet(23, 8) : quiet(null, null)" />
      </label>
      <div v-if="prefs.quiet_from !== null" class="mt-3 grid grid-cols-2 gap-3">
        <label><span class="bp-label">Desde</span>
          <select class="bp-input" :value="prefs.quiet_from" @change="quiet(hour($event), prefs!.quiet_to)"><option v-for="h in HOURS" :key="h" :value="h" :disabled="h === prefs.quiet_to">{{ h }}:00</option></select>
        </label>
        <label><span class="bp-label">Hasta</span>
          <select class="bp-input" :value="prefs.quiet_to" @change="quiet(prefs!.quiet_from, hour($event))"><option v-for="h in HOURS" :key="h" :value="h" :disabled="h === prefs.quiet_from">{{ h }}:00</option></select>
        </label>
      </div>
    </section>

    <!-- Instalar -->
    <section v-if="!bp.isStandalone()" class="bp-card">
      <p class="font-display text-xl font-extrabold">Instalar la app</p>
      <template v-if="props.canInstall">
        <p class="mt-1 text-sm text-white/60">Queda en tu pantalla de inicio como una app más.</p>
        <button class="bp-btn bp-btn-yellow mt-4 w-full" @click="emit('install')"><BpIcon name="download" :size="18" /> Instalar Buscapelea</button>
      </template>
      <ol v-else-if="bp.isIos()" class="mt-2 list-decimal space-y-1 pl-5 text-sm text-white/70">
        <li>Ábrela en <strong>Safari</strong>.</li>
        <li>Toca <strong>Compartir</strong> <BpIcon name="share" :size="14" class="inline" />.</li>
        <li>Elige <strong>«Agregar a inicio»</strong> y ábrela desde ese ícono.</li>
        <li>Entra a Ajustes y activa las notificaciones.</li>
      </ol>
      <p v-else class="mt-1 text-sm text-white/60">Usa el menú del navegador → «Instalar app» o «Agregar a pantalla de inicio».</p>
    </section>

    <p class="text-center text-xs text-white/40">
      Buscapelea es parte de <a href="/" class="underline">NEOTCG</a> · <a href="/terminos" class="underline">Términos</a>
    </p>
  </div>
</template>
