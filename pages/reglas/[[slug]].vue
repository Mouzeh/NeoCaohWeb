<script setup lang="ts">
// Un solo componente para /reglas, /reglas/muk (carta) y /reglas/bebes (duda)
definePageMeta({ key: "reglas", scrollToTop: (to, from) => to.name !== from.name });
</script>

<template>
  <ReglasGuia lang="es" />
</template>
