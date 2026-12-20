<script setup lang="ts">
import { computed } from "vue";
import { QuireToolbar } from "@quirekit/ui/vue";
import type { QuireKitToolbarEntry, QuireKitToolbarExecuteEvent, QuireKitToolbarRow } from "@quirekit/ui";
import "./styles.css";

const props = defineProps<{
  /** Block types and direct actions, five per row. */ readonly items: readonly QuireKitToolbarEntry[];
  /** Accessible toolbar name. */ readonly label: string;
}>();
const emit = defineEmits<{ /** One activated entry. */ execute: [event: QuireKitToolbarExecuteEvent] }>();
const rows = computed<readonly QuireKitToolbarRow[]>(() => Array.from({ length: Math.ceil(props.items.length / 5) }, (_, index) => ({
  value: `block-types-${index}`, label: props.label, items: props.items.slice(index * 5, index * 5 + 5)
})));
/** @param event - Vertical navigation leaving the horizontal grid for the menu rows. */
function enterMenuRows(event: KeyboardEvent): void {
  if (event.defaultPrevented || (event.key !== "ArrowDown" && event.key !== "ArrowUp")) return;
  // Keep the original key event for the menu's active-descendant navigation; only move focus.
  (event.currentTarget as HTMLElement).closest<HTMLElement>('[role="menu"]')?.focus({ preventScroll: true });
}
</script>

<template>
  <div class="qk-editor-block-type-preview" @keydown="enterMenuRows">
    <QuireToolbar class="qk-editor-block-type-toolbar" :rows="rows" :label="label" align="start" overflow="visible" preserve-focus data-block-types @execute="emit('execute', $event)" />
  </div>
</template>
