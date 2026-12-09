<script setup lang="ts">
import { QuireButton } from "@quirekit/ui/vue";

defineProps<{
  /** Language of the document workspace. */
  locale: string;
  /** Whether the selected appearance can be placed in the current document. */
  canPlace: boolean;
  /** Describes where the placement action puts the current appearance. */
  hint?: string | undefined;
}>();
const emit = defineEmits<{ /** Places the appearance with the document's selected placement options. */ place: [] }>();
defineSlots<{
  /** Placement options supported by this document format. */ options?(): unknown;
  /** Secondary placement actions, such as reserving an empty position. */ actions?(): unknown;
  /** Feedback about the current placement operation. */ feedback?(): unknown;
}>();
</script>

<template>
  <section class="qk-editor-seal-placement-controls">
    <h3>{{ locale === 'zh-CN' ? '放置方式' : 'Placement' }}</h3>
    <slot name="options" />
    <p v-if="hint">{{ hint }}</p>
    <div class="qk-editor-seal-placement-controls__actions">
      <QuireButton variant="outline" size="sm" :disabled="!canPlace" @click="emit('place')">
        {{ locale === 'zh-CN' ? '放置' : 'Place' }}
      </QuireButton>
      <slot name="actions" />
    </div>
    <slot name="feedback" />
  </section>
</template>

<style scoped>
.qk-editor-seal-placement-controls { display: grid; gap: var(--qk-space-inline); }
.qk-editor-seal-placement-controls h3 { margin: 0; font-size: 13px; font-weight: 600; }
.qk-editor-seal-placement-controls p { margin: 0; color: var(--qk-color-text-secondary); font-size: 12px; line-height: 1.6; }
.qk-editor-seal-placement-controls__actions { display: flex; flex-wrap: wrap; gap: var(--qk-space-inline); }
</style>
