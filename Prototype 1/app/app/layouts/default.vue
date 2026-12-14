<template>
  <div class="min-h-dvh">
    <header class="mx-auto flex w-full max-w-[860px] items-center justify-between gap-4 px-5 pt-5 sm:px-8 sm:pt-7">
      <NuxtLink to="/" aria-label="Attempt First, all exercises"><Logo /></NuxtLink>
    </header>
    <main id="main" tabindex="-1" class="mx-auto w-full max-w-[860px] px-5 pt-6 pb-20 outline-none sm:px-8 sm:pt-8">
      <slot />
    </main>
  </div>
</template>
