<script setup lang="ts">
import type { SliderRootEmits, SliderRootProps } from "reka-ui"
import type { HTMLAttributes } from "vue"
import { reactiveOmit } from "@vueuse/core"
import { cn } from "cn"
import { computed } from "vue"
import { SliderRange, SliderRoot, SliderThumb, SliderTrack, useForwardProps } from "reka-ui"

/**
 * A slider for a few whole-number choices (the number of hints).
 *
 * `thumbAlignment` defaults to "overflow": the thumb's centre sits exactly where the value is and the value follows
 * the pointer 1:1. reka-ui's default ("contain") keeps the thumb inside the track by measuring a grab offset on the
 * first pointer move; with Vue's async render that measurement often reads the thumb's old position, so a drag
 * landed one step off, jumped, or seemed to stop between two numbers.
 *
 * `marks` draws a number under every step, centred on the spot the thumb stops at, and clicking one picks it.
 * `lowest` stops the thumb at a value above `min` while the scale and marks still start at `min`.
 */
const props = withDefaults(
  defineProps<SliderRootProps & { class?: HTMLAttributes["class"]; label?: string; marks?: boolean; lowest?: number }>(),
  { thumbAlignment: "overflow", min: 0, max: 100, step: 1 },
)
const emits = defineEmits<SliderRootEmits>()

const delegatedProps = reactiveOmit(props, "class", "label", "marks", "lowest", "modelValue")
// Only props are forwarded: every value change goes through `update` below, so the parent never sees an unclamped one
const forwarded = useForwardProps(delegatedProps)

const floor = computed(() => Math.max(props.min, props.lowest ?? props.min))
const clamp = (v: number) => Math.min(props.max, Math.max(floor.value, Math.round(v / props.step) * props.step))

// Every value is snapped to a whole step and kept within [lowest, max] before it reaches the parent
const value = computed(() => (props.modelValue ?? [props.min]).map(clamp))
function update(v: number[] | undefined) {
  if (!v) return
  const next = v.map(clamp)
  if (next.some((n, i) => n !== value.value[i]) || next.length !== value.value.length) emits("update:modelValue", next)
}

const steps = computed(() => {
  const out: number[] = []
  for (let v = props.min; v <= props.max + 1e-9; v += props.step) out.push(Math.round(v * 1e6) / 1e6)
  return out
})
const pct = (v: number) => ((v - props.min) / (props.max - props.min || 1)) * 100
function pick(v: number) {
  if (props.disabled) return
  update(value.value.length > 1 ? value.value : [v])
}
</script>

<template>
  <div :class="cn('w-full', props.class)">
    <SliderRoot
      v-bind="forwarded"
      :model-value="value"
      data-slot="slider"
      class="relative flex w-full touch-none items-center select-none data-[disabled]:opacity-50 data-[orientation=vertical]:h-full data-[orientation=vertical]:min-h-44 data-[orientation=vertical]:w-auto data-[orientation=vertical]:flex-col"
      @update:model-value="update"
      @value-commit="emits('valueCommit', $event)"
    >
      <SliderTrack
        data-slot="slider-track"
        class="bg-muted relative grow overflow-hidden rounded-full data-[orientation=horizontal]:h-2 data-[orientation=horizontal]:w-full data-[orientation=vertical]:h-full data-[orientation=vertical]:w-1.5"
      >
        <SliderRange
          data-slot="slider-range"
          class="bg-primary absolute data-[orientation=horizontal]:h-full data-[orientation=vertical]:w-full"
        />
      </SliderTrack>

      <SliderThumb
        v-for="(_, key) in value"
        :key="key"
        data-slot="slider-thumb"
        :aria-label="label"
        class="bg-white border-primary ring-ring/50 block size-6 border-2 shrink-0 cursor-grab rounded-full shadow-sm transition-[color,box-shadow] hover:ring-4 focus-visible:ring-4 focus-visible:outline-hidden active:cursor-grabbing disabled:pointer-events-none disabled:opacity-50"
      />
    </SliderRoot>

    <div v-if="marks" class="relative mt-1 h-6" aria-hidden="true">
      <button
        v-for="v in steps"
        :key="v"
        type="button"
        tabindex="-1"
        class="text-muted-foreground hover:text-foreground absolute top-0 -translate-x-1/2 px-1.5 text-sm font-semibold tabular-nums transition-colors disabled:pointer-events-none disabled:opacity-40"
        :class="value.includes(v) && 'text-foreground'"
        :style="{ left: `${pct(v)}%` }"
        :disabled="disabled || v < floor"
        @click="pick(v)"
      >
        {{ v }}
      </button>
    </div>
  </div>
</template>
