<script setup lang="ts">
import { inject } from "vue";
import { QuireIcon, QuireToolbarAction, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui/vue";
import { editorUIContextCardPortal } from "./context";
import type { EditorUIContextCardActionProps } from "./types";

defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<EditorUIContextCardActionProps>(), { tooltip: undefined, tooltipVisible: undefined, disabled: false });
const emit = defineEmits<{ /** Reports activation of an enabled action. */ click: [] }>();
const portal = inject(editorUIContextCardPortal);
if (!portal) throw new Error("EditorUIContextCardAction must be rendered inside EditorUIContextCard.");
</script>

<template>
  <QuireTooltipRoot :open="props.tooltipVisible" :open-delay="280" placement="top">
    <QuireTooltipTrigger as-child>
      <!-- Pressing an action keeps focus, and so the caret, in the editor. -->
      <QuireToolbarAction v-bind="$attrs" class="qk-editor-context-card__action" :disabled="props.disabled" :label="props.label" :tooltip="false"
        :data-icon="props.icon" @pointerdown.prevent @activate="props.disabled || emit('click')">
        <QuireIcon :name="props.icon" />
      </QuireToolbarAction>
    </QuireTooltipTrigger>
    <QuireTooltipContent :portal-target="portal()">{{ props.tooltip ?? props.label }}</QuireTooltipContent>
  </QuireTooltipRoot>
</template>
