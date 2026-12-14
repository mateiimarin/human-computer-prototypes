<script setup lang="ts">
/** Decorative sun for the warm hero panels. Sits behind the panel's content; purely visual. */
</script>

<template>
  <svg
    aria-hidden="true"
    viewBox="0 0 260 200"
    preserveAspectRatio="xMaxYMin meet"
    class="pointer-events-none absolute top-0 right-0 h-full max-h-[190px] w-auto select-none sm:max-h-[230px]"
  >
    <circle cx="210" cy="10" r="150" fill="#fff" fill-opacity="0.16" />
    <circle cx="210" cy="10" r="112" fill="#fff" fill-opacity="0.2" />
    <circle cx="210" cy="10" r="76" fill="#ff6a1f" />
    <path d="M86 128 l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4z" fill="#fff" />
    <path d="M44 58 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5z" fill="#fff" fill-opacity="0.85" />
    <circle cx="140" cy="160" r="3" fill="#fff" fill-opacity="0.7" />
  </svg>
</template>
