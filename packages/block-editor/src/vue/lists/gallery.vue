<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorListPresetGallery, type EditorListAction } from "@quirekit/editor-ui/vue";
import { QuireButton, QuireField, QuireInputNumber, QuireSpace } from "@quirekit/ui/vue";
import { readBlockListFeature } from "../../lists/feature";
import { restoreBlockEditorFocus } from "../../ui/focus";

const { t, localize } = useBlockLocale();

const props = defineProps<{
  /** Owning session; gallery reads are limited to the opened popup. */
  readonly editor: Editor;
  /** Shared preset family. */
  readonly kind: "bullet" | "ordered";
}>();
const emit = defineEmits<{ close: [] }>();
const feature = readBlockListFeature(props.editor);
const items = computed(() => feature?.presets(props.editor).filter(item => item.kind === props.kind) ?? []);
const selected = computed(() => items.value.find(item => feature?.isPresetActive(props.editor, item.value))?.value ?? null);
const scopes = [{ value: "singleLevel", label: "单级列表" }, { value: "multilevel", label: "多级列表" }];
const start = ref("1");
const canContinue = feature?.canContinue(props.editor.state.pm) ?? false;
const canRestart = feature?.kind(props.editor.state.pm.selection.$from.parent, props.editor.state.doc) === "ordered";
const actions = computed<readonly EditorListAction[]>(() => {
  const clear = { key: "none", label: t("取消列表"), variant: "ghost" } as const;
  return props.kind === "ordered"
    ? [clear, { key: "continue", label: t("继续前一列表编号"), disabled: !canContinue }]
    : [clear];
});

/** @param key - Action requested below the preset grid. */
function applyAction(key: EditorListAction["key"]): void {
  if (key === "none") finish(props.editor.commands.clearBlockList());
  if (key === "continue") finish(props.editor.commands.continueBlockList());
}

/** @param accepted - Canonical command result. */
function finish(accepted: boolean): void {
  if (!accepted) return;
  emit("close");
  restoreBlockEditorFocus(props.editor);
}
</script>

<template>
  <EditorListPresetGallery :label="t(kind === 'bullet' ? '项目符号预设' : '编号预设')" :items="localize(items)"
    :scopes="localize(scopes)" :selected="selected" :actions="actions" @action="applyAction"
    @select="finish(editor.commands.applyBlockListPreset($event))">
    <QuireSpace v-if="kind === 'ordered'" gap="inline" :wrap="false" align="end" block>
      <QuireField :label="t('起始编号')" class="qk-layout-grow">
        <template #default="{ controlProps }">
          <QuireInputNumber v-bind="controlProps" v-model="start" :label="t('起始编号')" :min="1" :step="1" />
        </template>
      </QuireField>
      <QuireButton size="sm" :disabled="!canRestart || !Number.isInteger(Number(start)) || Number(start) < 1" @click="finish(editor.commands.restartBlockList(Number(start)))">{{ t("重新编号") }}</QuireButton>
    </QuireSpace>
  </EditorListPresetGallery>
</template>
