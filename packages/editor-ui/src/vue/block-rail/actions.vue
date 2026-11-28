<script setup lang="ts">
import { QuireIcon, QuireMenuItem, QuireMenuSeparator } from "@quirekit/ui/vue";
import type { EditorUIBlockActionsProps } from "./types";

// Copying is available unless the host says otherwise; Vue would otherwise read an omitted boolean as false.
const props = withDefaults(defineProps<EditorUIBlockActionsProps>(), { canCopy: true });
const emit = defineEmits<{
  /** Moves the range one block. */ move: [direction: -1 | 1];
  /** Copies or cuts the range. */ copy: [cut: boolean];
  /** Deletes the range. */ delete: [];
}>();
/** @param zh - Chinese label. @param en - English label. @returns Active label. */
const text = (zh: string, en: string): string => props.english ? en : zh;
</script>

<template>
  <QuireMenuSeparator />
  <QuireMenuItem value="up" :disabled="!canMoveUp" @select="emit('move', -1)"><template #leading><QuireIcon name="moveUp" style="color: var(--qk-color-info-text)" /></template>{{ text('上移', 'Move up') }}</QuireMenuItem>
  <QuireMenuItem value="down" :disabled="!canMoveDown" @select="emit('move', 1)"><template #leading><QuireIcon name="moveDown" style="color: var(--qk-color-info-text)" /></template>{{ text('下移', 'Move down') }}</QuireMenuItem>
  <QuireMenuSeparator />
  <QuireMenuItem value="copy" shortcut="⌘C" :close-on-select="false" :disabled="canCopy === false" @select="emit('copy', false)"><template #leading><QuireIcon name="copy" style="color: var(--qk-color-success-text)" /></template>{{ text('复制', 'Copy') }}</QuireMenuItem>
  <QuireMenuItem value="cut" shortcut="⌘X" :close-on-select="false" :disabled="!canCut" @select="emit('copy', true)"><template #leading><QuireIcon name="scissors" style="color: var(--qk-color-action-text)" /></template>{{ text('剪切', 'Cut') }}</QuireMenuItem>
  <QuireMenuItem value="delete" shortcut="⌫" tone="danger" :disabled="!canDelete" @select="emit('delete')"><template #leading><QuireIcon name="trash" /></template>{{ text('删除', 'Delete') }}</QuireMenuItem>
</template>
