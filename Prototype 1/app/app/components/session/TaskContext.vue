<script setup lang="ts">
import type { TaskContent } from "~/data/types";

defineProps<{ content: TaskContent; hideLabel?: boolean; large?: boolean }>();
</script>

<template>
  <div class="space-y-4">
    <p v-if="!hideLabel" class="text-muted-foreground text-xs font-bold tracking-wide uppercase">Exercise</p>
    <p :class="large ? 'text-[21px] leading-relaxed' : 'text-[17px] leading-relaxed'"><RichText :text="content.statement" /></p>
    <div v-if="content.givens.length" class="bg-muted space-y-1 rounded-xl" :class="large ? 'px-5 py-4 text-[20px] leading-9' : 'px-4 py-3 text-[17px] leading-8'">
      <p v-for="g in content.givens" :key="g"><RichText :text="g" /></p>
    </div>
    <CodeSnippet v-if="content.code" :code="content.code.source" :lang="content.code.lang" />
  </div>
</template>
