<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, reactive, ref } from "vue";
import { QuireField, QuireInputNumber, QuireButton, QuireSpace, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { BlockToolbarProps } from "../types";
import { blockParagraphFields as fields, blockParagraphInput, applyBlockParagraph } from "../../ui/toolbar/paragraph";
import type { BlockParagraphField } from "../../paragraph/types";

const { t } = useBlockLocale();
const props = defineProps<{ /** Shared toolbar popup and selected range. */ scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as BlockToolbarProps);
const draft = reactive(Object.fromEntries(fields.map(({ field }) => [field, blockParagraphInput(context.value.format, field)])));
const changed = new Set<BlockParagraphField>(), error = ref("");
const source = context.value.editor.state.pm;
/** @param field - Edited control. @param value - Local numeric text; no document write during typing. */
function update(field: BlockParagraphField, value: string): void { draft[field] = value; changed.add(field); }
/** Commits only edited fields in one undoable transaction at the captured selection. */
function apply(): void {
  const editor = context.value.editor;
  error.value = applyBlockParagraph(editor, source, changed, draft) ?? "";
  if (error.value) return;
  props.scope.setExpanded(false); editor.commands.focus();
}
</script>
<template>
  <QuireSpace orientation="vertical" gap="surfaceCompact" class="qk-block-paragraph-settings" :aria-label="t('段落设置')">
    <QuireField v-for="item in fields" :key="item.field" :label="t(item.label)">
      <QuireInputNumber :label="t(item.label)" :model-value="draft[item.field] ?? ''" :placeholder="t('继承或混合值')" width="100%"
        :min="item.min" :max="item.field === 'line' ? 10 : 1000 * 4 / 3" :step="item.field === 'line' ? 0.25 : 1"
        @update:model-value="update(item.field, $event)" />
    </QuireField>
    <p v-if="error" role="alert">{{ t(error) }}</p>
    <QuireButton @click="apply">{{ t("应用段落设置") }}</QuireButton>
  </QuireSpace>
</template>
