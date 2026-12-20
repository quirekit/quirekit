<script setup lang="ts">
import { ref } from "vue";
import { QuireIcon, QuireIconButton, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";

defineProps<{
  /** Share a title bar on narrow screens without reserving a rail. */ inline?: boolean;
  /** Localized panel name. */ label: string;
  /** Panel icon from the shared catalog. */ icon: string;
  /** Whether this panel is currently visible. */ active: boolean;
  /** Temporarily unavailable while the document is loading. */ disabled?: boolean;
  /** Mounted panel controlled by the button, when available. */ controls?: string | undefined;
}>();
const emit = defineEmits<{ toggle: [] }>();
const host = ref<HTMLElement>();
/** Restore keyboard focus after the user closes the panel from within. */
function focus(): void { host.value?.querySelector("button")?.focus({ preventScroll: true }); }
defineExpose({ focus });
</script>

<template>
  <div ref="host" :class="inline ? 'qk-editor-inline-toggle' : 'qk-editor-side-toggle'">
    <QuireTooltipRoot :placement="inline ? 'bottom' : 'left'" :open-delay="420">
      <QuireTooltipTrigger as-child>
        <QuireIconButton :label="label" variant="ghost" :size="inline ? 'md' : 'sm'" :disabled="disabled" :aria-pressed="active"
          :aria-expanded="active" :aria-controls="controls" @mousedown.prevent @click="emit('toggle')">
          <QuireIcon :name="icon" :size="16" />
        </QuireIconButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent :content="label" />
    </QuireTooltipRoot>
  </div>
</template>
