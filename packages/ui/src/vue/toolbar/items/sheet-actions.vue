<script setup lang="ts">
import { inject, onBeforeUnmount } from "vue";
import { toolbarSheetFooterKey } from "./sheet-context";

// Confirming actions of a popup body. A bottom sheet shows them beside its Cancel
// button; an anchored popover keeps them where the body places them.
defineSlots<{
  /** Buttons that write the draft; `sheet` tells whether a Cancel button already stands beside them. */
  default: (scope: { sheet: boolean }) => unknown;
}>();
const sheet = inject(toolbarSheetFooterKey, undefined);
const footer = sheet?.footer;
if (sheet) onBeforeUnmount(sheet.draft());
</script>

<template>
  <slot v-if="!sheet" :sheet="false" />
  <Teleport v-else-if="footer" :to="footer"><slot :sheet="true" /></Teleport>
</template>
