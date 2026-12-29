<script setup lang="ts">
import { computed } from "vue";
import type { QuireDocumentChange } from "@quirekit/ai-runtime";
import { QuireButton, QuireCollapsible } from "@quirekit/ui/vue";
import type { AiChatImage } from "../types";
import { chatReviewChange } from "../transcript/review/changes";
import ReviewObjects from "./review-objects.vue";

const props = defineProps<{
  /** Block-level changes in document order. */
  readonly changes: readonly QuireDocumentChange[];
  /** Product language. */
  readonly locale: "zh-CN" | "en";
  /** Whether each change can be shown in the document. */
  readonly locatable?: boolean;
  /** Host resolver for the images of changed objects; omitted lists them by name only. */
  readonly resolveImage?: ((source: unknown) => Promise<AiChatImage | null>) | undefined;
}>();
const emit = defineEmits<{
  /** Asks the host to show one change in the document. */
  locate: [change: QuireDocumentChange];
}>();

const rows = computed(() => props.changes.map(change => chatReviewChange(change, props.locale)));
</script>

<template>
  <ol class="qk-ai-review__changes">
    <li v-for="(row, index) in rows" :key="index" class="qk-ai-review__change" :data-kind="row.change.kind">
      <component :is="locatable && row.change.source ? QuireButton : 'div'" :layout="locatable && row.change.source ? 'content' : undefined"
        class="qk-ai-review__entry" :type="locatable && row.change.source ? 'button' : undefined"
        :title="locatable && row.change.source ? row.locate : undefined" @click="locatable && row.change.source && emit('locate', row.change)">
        <span v-if="row.where" class="qk-ai-review__where">{{ row.where }}</span>
        <span v-if="row.change.decision" class="qk-ai-review__what">
          <span class="qk-ai-review__tag">{{ row.tag }}</span>
          <span class="qk-ai-review__where">{{ row.excerpt }}</span>
        </span>
        <span v-if="row.change.kind !== 'edited'" class="qk-ai-review__what">
          <span class="qk-ai-review__tag">{{ row.tag }}</span>
          <component :is="row.change.kind === 'inserted' ? 'ins' : 'del'" class="qk-ai-review__text">{{ row.excerpt }}</component>
          <span v-if="row.empty" class="qk-ai-review__where">{{ row.empty }}</span>
        </span>
        <span v-if="row.pieces" class="qk-ai-review__what">
          <template v-for="(piece, i) in row.pieces" :key="i">
            <del v-if="piece.kind === 'removed'" class="qk-ai-review__text">{{ piece.text }}</del>
            <template v-else-if="piece.kind === 'inserted'">
              <span v-if="piece.replacement" class="qk-ai-review__replacement" aria-hidden="true">→</span>
              <ins class="qk-ai-review__text">{{ piece.text }}</ins>
            </template>
            <span v-else>{{ piece.text }}</span>
          </template>
        </span>
        <span v-if="row.formats.length && !row.disclosure" class="qk-ai-review__formats">
          <span v-for="(format, i) in row.formats" :key="i">{{ format }}</span>
        </span>
      </component>
      <QuireCollapsible v-if="row.disclosure" variant="plain" size="sm" trigger-variant="text" indicator-placement="inline"
        :title="row.disclosure" lazy-mount>
        <template #trigger><span class="qk-ai-review__format-label">{{ row.disclosure }}</span></template>
        <div class="qk-ai-review__formats">
          <span v-for="(format, i) in row.formats" :key="i">{{ format }}</span>
        </div>
      </QuireCollapsible>
      <ReviewObjects v-if="resolveImage && row.change.objects?.length" :objects="row.change.objects" :locale="locale" :resolve-image="resolveImage" />
    </li>
  </ol>
</template>
