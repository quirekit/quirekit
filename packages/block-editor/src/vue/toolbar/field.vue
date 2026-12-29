<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, watch } from "vue";
import { EditorUIFontField, EditorUIFontSizeField } from "@quirekit/editor-ui/vue";
import { QuireSelect, QuireToolbarField, type QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import { blockFontChoices, blockFontSizeField, blockTypeChoices } from "../../ui/toolbar/options";
import type { BlockToolbarProps } from "../types";
import type { EditorState } from "@quirekit/pm";
import { useBlockFontScope } from "./fonts/state";
import { commitBlockField } from "../../ui/toolbar/fields";

const { t, localize, locale } = useBlockLocale();
const props = defineProps<{ /** Public shared toolbar scope. */ readonly scope: QuireKitToolbarRendererScope }>();
const context = computed(() => props.scope.context as BlockToolbarProps);
const kind = computed(() => props.scope.item.value);
const fontScope = useBlockFontScope(context.value.editor);
const family = computed(() => fontScope.target.value === "all" ? context.value.format.font : context.value.format.fonts[fontScope.target.value]);
const value = computed(() => family.value === null ? null : family.value ? `font:${family.value}` : "font:default");
const placeholder = computed(() => family.value === null ? t("混合字体") : family.value || t("默认字体"));
const sizeField = computed(() => blockFontSizeField(locale.value, context.value.format.size));
let source: EditorState | null = null;
watch(() => props.scope.expanded, open => { if (open) source = context.value.editor.state.pm; });
/** @param next - Public field selection; delayed commits retain their exact source range. */
function select(next: string | number | null | undefined): void {
  if (!props.scope.disabled && commitBlockField(context.value.editor,source,kind.value,fontScope.target.value,next,props.scope.execute)) {
    props.scope.setExpanded(false);
  }
}
</script>
<template>
 <QuireToolbarField v-if="kind === 'block'" v-slot="{ size }" :label="t(scope.item.label)" :expanded="scope.expanded" :disabled="scope.disabled" width="126px">
  <QuireSelect :label="t(scope.item.label)" :size="size" width="126px" content-width="180px" :model-value="context.format.block" :items="localize(blockTypeChoices)"
   :placeholder="t('混合格式')" :disabled="scope.disabled" :open="scope.expanded" @update:open="scope.setExpanded($event === true)" @update:model-value="select" />
 </QuireToolbarField>
 <EditorUIFontSizeField v-else-if="kind === 'size'" :scope="scope" :label="t(scope.item.label)" v-bind="sizeField" @select="select" />
 <EditorUIFontField v-else :scope="scope" kind="family" :label="t(scope.item.label)" :value="value" :options="localize(blockFontChoices)" :placeholder="placeholder"
  :format-state="value === null ? 'mixed' : 'single'" allow-custom-value @select="select" />
</template>
