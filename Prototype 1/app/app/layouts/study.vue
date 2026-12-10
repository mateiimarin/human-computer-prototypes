<script setup lang="ts">
// The study's own screens (welcome and end) look deliberately unlike the app: white, quiet, nothing but the text.
useHead({ htmlAttrs: { class: "study-page" }, meta: [{ name: "theme-color", content: "#ffffff" }] });
</script>

<template>
  <div class="study-shell min-h-dvh">
    <main id="main" tabindex="-1" class="mx-auto w-full max-w-[620px] px-6 pt-16 pb-24 outline-none sm:pt-24">
      <slot />
    </main>
  </div>
</template>
