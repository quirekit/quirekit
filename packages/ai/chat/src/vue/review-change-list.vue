<script setup lang="ts">
import type { QuireDocumentChange } from "@quirekit/ai-runtime";
import { QuireButton, QuireCollapsible } from "@quirekit/ui/vue";
import type { AiChatImage } from "../types";
import { describeFormatChange, trimKeptText } from "./review-changes";
import ReviewObjects from "./review-objects.vue";

defineProps<{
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

/** Keep the only explanation of a formatting-only edit visible.
 * @param change - Changes to one block in document order.
 * @returns Whether the text preview already describes an edit apart from its formatting.
 */
function hasTextChange(change: QuireDocumentChange): boolean {
  return change.kind !== "edited" || !!change.text?.some(piece => piece.kind !== "same");
}
</script>

<template>
  <ol class="qk-ai-review__changes">
    <li v-for="(change, index) in changes" :key="index" class="qk-ai-review__change" :data-kind="change.kind">
      <component :is="locatable && change.source ? QuireButton : 'div'" :layout="locatable && change.source ? 'content' : undefined" class="qk-ai-review__entry" :type="locatable && change.source ? 'button' : undefined"
        :title="locatable && change.source ? (locale === 'zh-CN' ? '在文档中查看' : 'Show in document') : undefined" @click="locatable && change.source && emit('locate', change)">
        <span v-if="change.section || (change.kind === 'edited' && !change.text)" class="qk-ai-review__where">
          {{ [change.section, change.kind === 'edited' && !change.text ? change.excerpt || (locale === 'zh-CN' ? '空段落' : 'Empty paragraph') : undefined].filter(Boolean).join(' · ') }}
        </span>
        <span v-if="change.kind !== 'edited'" class="qk-ai-review__what">
          <span class="qk-ai-review__tag">{{ change.kind === 'inserted' ? (locale === 'zh-CN' ? '新增' : 'Added') : (locale === 'zh-CN' ? '删除' : 'Removed') }}</span>
          <component :is="change.kind === 'inserted' ? 'ins' : 'del'" class="qk-ai-review__text">{{ change.excerpt || (locale === 'zh-CN' ? '空段落' : 'Empty paragraph') }}</component>
        </span>
        <span v-if="change.text" class="qk-ai-review__what">
          <template v-for="(piece, pieceIndex) in trimKeptText(change.text)" :key="pieceIndex">
            <del v-if="piece.kind === 'removed'" class="qk-ai-review__text">{{ piece.text }}</del>
            <template v-else-if="piece.kind === 'inserted'">
              <span v-if="change.text[pieceIndex - 1]?.kind === 'removed'" class="qk-ai-review__replacement" aria-hidden="true">→</span>
              <ins class="qk-ai-review__text">{{ piece.text }}</ins>
            </template>
            <span v-else>{{ piece.text }}</span>
          </template>
        </span>
        <span v-if="change.formats.length && (!hasTextChange(change) || change.formats.length === 1)" class="qk-ai-review__formats">
          <span v-for="(format, i) in change.formats" :key="i">{{ describeFormatChange(format, locale) }}</span>
        </span>
      </component>
      <QuireCollapsible v-if="change.formats.length > 1 && hasTextChange(change)" variant="plain" size="sm" trigger-variant="text" indicator-placement="inline"
        :title="locale === 'zh-CN' ? `${change.formats.length} 项格式调整` : `${change.formats.length} formatting changes`" lazy-mount>
        <template #trigger><span class="qk-ai-review__format-label">{{ locale === 'zh-CN' ? `${change.formats.length} 项格式调整` : `${change.formats.length} formatting changes` }}</span></template>
        <div class="qk-ai-review__formats">
          <span v-for="(format, i) in change.formats" :key="i">{{ describeFormatChange(format, locale) }}</span>
        </div>
      </QuireCollapsible>
      <ReviewObjects v-if="resolveImage && change.objects?.length" :objects="change.objects" :locale="locale" :resolve-image="resolveImage" />
    </li>
  </ol>
</template>
