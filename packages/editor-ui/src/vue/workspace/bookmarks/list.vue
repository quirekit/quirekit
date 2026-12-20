<script setup lang="ts">
import { QuireButton, QuireIcon, QuireIconButton } from "@quirekit/ui/vue";
import "./styles.css";

defineProps<{
  /** Stable names and previews in the order chosen by the host editor. */
  readonly entries: readonly {
    /** Unique bookmark destination. */
    readonly name: string;
    /** Text around the destination, when present. */
    readonly preview?: string;
  }[];
  /** Hint for navigating to the destination. */
  readonly goToLabel: string;
  /** Accessible name of the removal action. */
  readonly deleteLabel: string;
  /** Localized description of an empty destination. */
  readonly emptyPreview: string;
  /** Read-only documents still support navigation. */
  readonly readOnly?: boolean;
  /** Disable both actions while a previous command is pending. */
  readonly busy?: boolean;
}>();
defineEmits<{
  /** Navigate to an existing bookmark in the host document. */
  navigate: [name: string];
  /** Request deletion through the host's history and permission checks. */
  remove: [name: string];
}>();
</script>

<template>
  <ul class="qk-editor-bookmarks" data-field="bookmark-list">
    <li v-for="entry in entries" :key="entry.name" class="qk-layout-row-tight">
      <QuireButton
        variant="text"
        class="qk-editor-bookmarks__target qk-layout-grow"
        :title="goToLabel"
        :disabled="busy"
        data-action="bookmark-goto"
        @click="$emit('navigate', entry.name)"
      >
        <span class="qk-layout-truncate">{{ entry.name }}</span>
        <span class="qk-layout-truncate qk-layout-caption">{{ entry.preview || emptyPreview }}</span>
      </QuireButton>
      <QuireIconButton
        size="xs"
        class="qk-editor-bookmarks__delete"
        :label="deleteLabel"
        :title="deleteLabel"
        :disabled="busy || readOnly"
        data-action="bookmark-delete"
        @click="$emit('remove', entry.name)"
      ><QuireIcon name="trash" /></QuireIconButton>
    </li>
  </ul>
</template>
