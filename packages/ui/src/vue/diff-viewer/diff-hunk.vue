<script setup lang="ts">
import { diffWindow } from '../../components/diff-viewer/window';
import { computed, ref } from 'vue';
import { useQuireKitMessages } from '../locale-provider/context';
import type { DiffHunk, DiffRow } from '../../components/diff-viewer/types';

/** A single independently collapsible unified-diff hunk. */
interface Props {
  /** Verified hunk and its old/new line numbers. */
  readonly hunk: DiffHunk;
  /** Maximum initially visible row count. */
  readonly maxVisibleLines: number;
}

const props = defineProps<Props>();
const text = useQuireKitMessages('diffViewer');
const open = ref(true);
const showAll = ref(false);
const projection = computed(() => diffWindow(props.hunk.rows, showAll.value ? Infinity : props.maxVisibleLines));

/** @param value - Optional line number. @returns Text for this side of the hunk. */
function numberText(value: DiffRow['oldNumber']): string {
  return value === null ? '' : String(value);
}
</script>

<template>
  <section class="qk-diff-viewer__hunk" :aria-label="text.hunk(hunk.index + 1)">
    <button type="button" class="qk-diff-viewer__hunk-toggle" :aria-expanded="open" @click="open = !open">
      <span class="qk-diff-viewer__chevron" aria-hidden="true">{{ open ? '⌄' : '›' }}</span>
      <span class="qk-diff-viewer__hunk-header">{{ hunk.header }}</span>
      <span class="qk-diff-viewer__hunk-count">+{{ hunk.additions }} −{{ hunk.removals }}</span>
    </button>
    <div v-if="open" class="qk-diff-viewer__hunk-body" :style="{ '--qk-diff-number-digits': projection.digits }">
      <button v-if="projection.before" type="button" class="qk-diff-viewer__reveal" @click="showAll = true">
        {{ text.revealBefore(projection.before) }}
      </button>
      <div v-for="(row, index) in projection.visible" :key="projection.before + index" class="qk-diff-viewer__line" :data-kind="row.kind">
        <span class="qk-diff-viewer__number" :aria-label="row.oldNumber === null ? undefined : text.oldLine(row.oldNumber)">{{ numberText(row.oldNumber) }}</span>
        <span class="qk-diff-viewer__number" :aria-label="row.newNumber === null ? undefined : text.newLine(row.newNumber)">{{ numberText(row.newNumber) }}</span>
        <span class="qk-diff-viewer__marker" :aria-label="row.kind === 'added' ? text.added : row.kind === 'removed' ? text.removed : undefined"
          :aria-hidden="row.kind === 'context' || row.kind === 'note' ? true : undefined">{{ row.kind === 'added' ? '+' : row.kind === 'removed' ? '−' : ' ' }}</span>
        <span class="qk-diff-viewer__text">{{ row.text }}</span>
      </div>
      <button v-if="projection.after" type="button" class="qk-diff-viewer__reveal" @click="showAll = true">
        {{ text.revealAfter(projection.after) }}
      </button>
    </div>
  </section>
</template>
