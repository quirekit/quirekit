<script setup lang="ts">
import { useBlockLocale } from "../../localization/use-locale";
import { reactive, useId, watch } from "vue";
import type { EditorState } from "@quirekit/pm";
import { EditorUIFontInput } from "@quirekit/editor-ui/vue";
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { QuireButton } from "@quirekit/ui/vue";
import type { BlockToolbarProps } from "../../types";
import { blockScriptLabels as labels, setBlockFonts } from "../../../ui/toolbar/fonts";
import { blockScriptFontOptions } from "../../../ui/toolbar/options";
import { useBlockFontScope } from "./state";
import { restoreBlockEditorFocus } from "../../../ui/focus";

const { t, localize } = useBlockLocale();
const formId = useId();
const props = defineProps<BlockToolbarProps>();
const { dialog } = useBlockFontScope(props.editor);
const draft = reactive({ eastAsia: "", latin: "", complexScript: "" });

let source: EditorState | null = null;
watch(dialog, open => { if (open) { source = props.editor.state.pm; Object.assign(draft, props.format.fonts); } });
/** Commits independent script families together to the captured selection. */
function apply(): void {
 if (source && setBlockFonts(props.editor, source, draft)) restoreBlockEditorFocus(props.editor);
 dialog.value = false;
}
</script>
<template>
 <EditorToolDialog v-if="dialog" v-model:open="dialog" :restore-focus="false" :title="t('字体配置')" size="mini" height="auto">
   <form :id="formId" class="qk-layout-panel" @submit.prevent="apply">
    <EditorUIFontInput v-for="(label, target) in labels" :key="target" :label="t(label)" :value="draft[target] || null" :placeholder="t('继承默认字体')"
     :options="localize(blockScriptFontOptions)" :disabled="!editable" allow-custom-value @select="draft[target] = $event ?? ''" />
   </form>
   <template #footer><QuireButton variant="text" @click="dialog = false">{{ t("取消") }}</QuireButton><QuireButton :disabled="!editable" type="submit" :form="formId">{{ t("应用") }}</QuireButton></template>
 </EditorToolDialog>
</template>
