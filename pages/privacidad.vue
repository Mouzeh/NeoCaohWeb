<script setup lang="ts">
usePageSeo({
  title: 'Política de privacidad — NEOTCG',
  description: 'Qué datos guarda NEOTCG (NeoCaoh), para qué los usa, con quién los comparte y cómo pedir que los borremos.',
})

// Si cambia lo que guarda el servidor (cuentas, multiAccounts, limpieza de chats), hay que cambiar esta página.
const sections = [
  {
    id: 'cuenta', title: 'Tu cuenta',
    text: ['Para jugar guardamos lo que hace falta para reconocerte:'],
    points: [
      'Tu nombre de entrenador, que es público.',
      'Tu correo, que no mostramos a otros jugadores.',
      'Tu contraseña cifrada: no podemos leerla.',
      'Tu cumpleaños, si decides ponerlo: sólo el día y el mes, sin el año. No lo mostramos a otros jugadores y puedes quitarlo cuando quieras. Lo usamos para darte un regalo ese día y en la carta «_____’s Pikachu»: si la juegas ese día, tu rival puede notarlo.',
    ],
  },
  {
    id: 'google', title: 'Si entras con Google',
    text: [
      'Google nos confirma quién eres. De esa respuesta guardamos sólo dos datos: tu correo y el identificador de tu cuenta de Google.',
      'Los usamos únicamente para crear tu cuenta y dejarte entrar. No pedimos acceso a tu Gmail, tus contactos ni tus archivos, no guardamos tu contraseña de Google y no usamos estos datos para publicidad.',
      'Puedes quitarnos el permiso cuando quieras en la configuración de seguridad de tu cuenta de Google.',
    ],
  },
  {
    id: 'juego', title: 'Lo que haces en el juego',
    text: ['Guardamos tu colección, tus mazos, tus partidas, tus torneos y tus intercambios. Parte de eso es público, como tu ficha de jugador y el ranking.'],
    points: [
      'También guardamos los mensajes del chat y los privados, para mostrarlos y para revisar denuncias.',
      'Los mensajes del chat se borran después de unos 30 días y los privados, después de 90.',
      'Si activas los avisos de Buscapelea, guardamos la dirección que tu navegador usa para recibirlos.',
    ],
  },
  {
    id: 'seguridad', title: 'Seguridad y trampas',
    text: [
      'Para detectar cuentas múltiples anotamos una huella de tu dispositivo y de tu dirección IP. La huella no permite recuperar el dato original; de la IP conservamos sólo la primera parte. Se borra después de 90 días sin uso.',
    ],
  },
  {
    id: 'compartir', title: 'Con quién los compartimos',
    text: ['No vendemos tus datos. Pasan por los proveedores que hacen funcionar el servicio, y sólo para eso:'],
    points: [
      'Fly.io aloja el servidor del juego y Vercel, esta web.',
      'Cloudflare entrega las descargas del juego.',
      'Google confirma tu cuenta si entras con ella y envía nuestros correos.',
    ],
    after: 'También podríamos entregarlos si una ley nos obliga.',
  },
  {
    id: 'derechos', title: 'Ver, corregir o borrar tus datos',
    text: [
      'Puedes eliminar tu cuenta tú mismo en neotcg.cl/cuenta. Tienes 7 días para arrepentirte; después se borran tu correo, tu nombre, tu colección, tu progreso y tus mensajes. Si tienes una partida, un torneo o una puja a medias, se borra cuando termine.',
      'Los resultados que también son de otros jugadores, como partidas, torneos e intercambios, se conservan a nombre de «Eliminado», sin tu nombre ni tu correo. La huella contra cuentas múltiples vence sola a los 90 días.',
      'Hacemos copias de seguridad de la base de datos. Una cuenta eliminada puede seguir en las copias antiguas hasta 12 meses, y sólo las usamos si hay que recuperar el servicio.',
      'Para pedir una copia de tus datos o una corrección, o si tu cuenta está suspendida y quieres que la borremos, escríbenos desde su correo.',
      'Si tienes menos de 13 años, necesitas la autorización de tu madre, padre o tutor para jugar. Esa persona también puede pedirnos que borremos la cuenta.',
    ],
  },
  {
    id: 'cambios', title: 'Cambios en esta política',
    text: ['Si cambiamos algo importante, lo avisaremos en el juego o en esta web antes de aplicarlo.'],
  },
]
</script>

<template>
  <div class="bg-night text-white min-h-screen">
    <PageHero
      sub="Legal"
      big="datos"
      :title="['Política de', 'privacidad']"
      description="Qué guardamos de ti, para qué lo usamos y cómo pedir que lo borremos."
    />

    <section class="px-6 md:px-[6vw] pt-16 pb-28">
      <div class="max-w-[1300px] mx-auto grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-12">
        <nav class="hidden lg:block" aria-label="Índice">
          <ul class="sticky top-28 space-y-1 list-none">
            <li v-for="s in sections" :key="s.id">
              <a :href="`#${s.id}`" class="block py-1.5 font-display font-bold text-white/60 no-underline hover:text-aqua transition-colors">{{ s.title }}</a>
            </li>
          </ul>
        </nav>

        <div class="max-w-[720px]">
          <p class="text-white/60 mb-10">Última actualización: 27 de diciembre de 2026. NEOTCG también se conoce como NeoCaoh.</p>

          <article
            v-for="s in sections" :id="s.id" :key="s.id"
            class="scroll-mt-28 py-10 border-t border-white/10 first-of-type:border-t-0 first-of-type:pt-0"
          >
            <h2 class="font-display font-black italic uppercase text-3xl md:text-4xl leading-none">{{ s.title }}</h2>
            <div class="mt-5 space-y-4 text-white/75 leading-relaxed">
              <p v-for="t in s.text" :key="t">{{ t }}</p>
              <ul v-if="s.points" class="space-y-2.5 list-none">
                <li v-for="p in s.points" :key="p" class="flex gap-3">
                  <span class="mt-2 w-2 h-2 rotate-45 bg-aqua shrink-0" aria-hidden="true" />
                  <span>{{ p }}</span>
                </li>
              </ul>
              <p v-if="s.after">{{ s.after }}</p>
              <p v-if="s.id === 'derechos'">
                Nuestro correo es <a href="mailto:rudyedgardo1997@gmail.com" class="text-aqua underline underline-offset-2">rudyedgardo1997@gmail.com</a>.
              </p>
            </div>
          </article>

          <div class="flex flex-wrap gap-3 mt-8">
            <NuxtLink to="/terminos" class="btn-outline">Términos</NuxtLink>
            <NuxtLink to="/cookies" class="btn-outline">Política de cookies</NuxtLink>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
