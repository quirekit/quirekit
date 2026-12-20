<script setup lang="ts">
import type { QuireKitIconSize } from "@quirekit/ui";
import { QuireIcon, QuireIconButton, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui/vue";

defineOptions({ inheritAttrs: false });
defineProps<{
  /** Localized menu name shared by the icon button and its tooltip. */
  readonly label: string;
  /** Icon size selected by the workspace for its title bar. */
  readonly iconSize?: QuireKitIconSize | undefined;
}>();
</script>

<template>
  <QuireTooltipRoot :trigger-id="($attrs.id as string | undefined)" placement="bottom"
    :disabled="$attrs['aria-expanded'] === true || $attrs['aria-expanded'] === 'true'">
    <QuireTooltipTrigger as-child>
      <QuireIconButton v-bind="$attrs" :label="label" size="sm" variant="ghost" class="qk-editor-file-trigger shrink-0">
        <QuireIcon name="menu" :size="iconSize" />
      </QuireIconButton>
    </QuireTooltipTrigger>
    <QuireTooltipContent :content="label" />
  </QuireTooltipRoot>
</template>
