<script setup lang="ts">
import { QuireButton } from "@quirekit/ui/vue";
import "./styles.css";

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
  <section class="qk-editor-seal-placement-controls qk-layout-field">
    <h3>{{ locale === 'zh-CN' ? '放置方式' : 'Placement' }}</h3>
    <slot name="options" />
    <p v-if="hint">{{ hint }}</p>
    <div class="qk-editor-seal-placement-controls__actions qk-layout-options">
      <QuireButton variant="outline" size="sm" :disabled="!canPlace" @click="emit('place')">
        {{ locale === 'zh-CN' ? '放置' : 'Place' }}
      </QuireButton>
      <slot name="actions" />
    </div>
    <slot name="feedback" />
  </section>
</template>
