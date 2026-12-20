<script setup lang="ts">
import { nextTick, onMounted, ref } from "vue";
import { QuireButton, QuireColorEditor, QuireColorPalette, QuireColorPickerRoot } from "@quirekit/ui/vue";
import type { QuireKitColorPickerProps, QuireKitColorRows } from "@quirekit/ui";

const props = defineProps<{
  /** Initial colour for this menu opening. */
  color: string;
  /** Whether the current target has no direct colour. */
  resetActive: boolean;
  /** Localized reset action. */
  resetLabel: string;
  /** Localized confirmation for a precise colour. */
  applyLabel: string;
  /** Whether the precise editor is available. */
  showMore: boolean;
  /** Fixed rows when the product limits the palette. */
  colors?: QuireKitColorRows | undefined;
  /** Recent colours owned by this editor instance. */
  recentColors?: readonly string[];
  /** Target may no longer be editable. */
  disabled?: boolean;
  /** Product style hook common to both menu screens. */
  contentClass?: string;
  /** Product style hook for the confirmation action. */
  actionsClass?: string;
  /** Mark the portalled format choices as part of the same editing session. */
  formatContentAttributes?: QuireKitColorPickerProps["formatContentAttributes"];
}>();
const emit = defineEmits<{ commit: [color: string | null] }>();
const draft = ref(props.color);
const precise = ref(false);
const surface = ref<HTMLElement>();

/** @param event - Keep swatch and field navigation local while Escape dismisses the parent menu. */
function keydown(event: KeyboardEvent): void {
  if (event.key !== "Escape") event.stopPropagation();
}

// A native menu highlights menu items. Its embedded palette needs its own keyboard entry point.
onMounted(() => {
  void nextTick(() => surface.value?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true }));
});
</script>

<template>
  <div ref="surface" @keydown="keydown">
    <QuireColorPickerRoot v-model="draft" inline :disabled="disabled">
      <QuireColorPalette v-if="!precise" class="qk-layout-color-menu" :class="contentClass" :reset-label="resetLabel"
        :show-more="showMore" v-bind="{ ...(colors ? { colors } : {}), ...(recentColors ? { recentColors } : {}) }"
        :reset-active="resetActive" :close-on-commit="false" @commit="emit('commit', $event)"
        @reset="emit('commit', null)" @more="precise = true" />
      <QuireColorEditor v-else class="qk-layout-color-menu" :class="contentClass" :show-alpha="false" show-back
        :format-content-attributes="formatContentAttributes" @back="precise = false">
        <template #headerActions>
          <QuireButton :class="actionsClass" color="primary" variant="text" :disabled="disabled" @click="emit('commit', draft)">
            {{ applyLabel }}
          </QuireButton>
        </template>
      </QuireColorEditor>
    </QuireColorPickerRoot>
  </div>
</template>
