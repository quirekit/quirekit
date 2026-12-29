<script setup lang="ts">
import { ref, useId, watch } from "vue";
import { QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui/vue";
defineProps<{
  /** Name of the setting. */
  label: string;
  /** Name of the current value. */
  text: string;
  /** CSS `background-image` of the current value; null for none, undefined when several values differ. */
  swatch?: string | null | undefined;
  /** Whether editing is blocked. */
  disabled?: boolean;
}>();
defineSlots<{
  /** Controls of the setting. */
  default: () => unknown;
  /** Picture of the current value in place of the image. */
  swatch?: () => unknown;
}>();
// The controls are created when they are first needed and stay while the popover fades out.
const open = ref(false), used = ref(false), row = ref<HTMLElement>(), value = useId();
watch(open, () => { used.value = true; }, { flush: "sync" });
/** @param event - Press outside the popover. The line itself closes it with the click that follows. */
function keep(event: Event): void {
  const { originalEvent } = (event as CustomEvent<{ readonly originalEvent: Event }>).detail;
  if (row.value?.contains(originalEvent.target as Node)) event.preventDefault();
}
</script>
<template>
  <QuirePopoverRoot v-model:open="open" placement="bottom-end" @interact-outside="keep">
    <label ref="row" class="qk-editor-setting-row qk-layout-row"><span>{{ label }}</span>
      <span class="qk-editor-setting-row__value"><span :id="value">{{ text }}</span>
        <QuirePopoverTrigger as-child>
          <button type="button" class="qk-color-picker__trigger qk-color-picker__trigger--md" :aria-label="label" :aria-describedby="value" :disabled="disabled">
            <span v-if="swatch === null" class="qk-color-picker__trigger-none" />
            <span v-else class="qk-editor-setting-row__swatch" :style="swatch && { backgroundImage: swatch }"><slot name="swatch" /></span>
          </button>
        </QuirePopoverTrigger></span></label>
    <QuirePopoverContent class="qk-editor-setting-popover" :aria-label="label" width="264px" :show-arrow="false"><slot v-if="used" /></QuirePopoverContent>
  </QuirePopoverRoot>
</template>
