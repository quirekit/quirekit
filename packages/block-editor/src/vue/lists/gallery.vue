<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref } from "vue";
import type { Editor } from "@quirekit/core";
import { EditorListPresetGallery, type EditorListAction } from "@quirekit/editor-ui/vue";
import { QuireButton, QuireField, QuireInputNumber, QuireSpace } from "@quirekit/ui/vue";
import { blockListGallery } from "../../ui/toolbar/lists";
import { restoreBlockEditorFocus } from "../../ui/focus";

const { t, localize } = useBlockLocale();

const props = defineProps<{
  /** Owning session; gallery reads are limited to the opened popup. */
  readonly editor: Editor;
  /** Shared preset family. */
  readonly kind: "bullet" | "ordered";
}>();
const emit = defineEmits<{ close: [] }>();
const gallery = computed(() => blockListGallery(props.editor, props.kind));
const start = ref("1");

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
  <EditorListPresetGallery :label="t(kind === 'bullet' ? '项目符号预设' : '编号预设')" :items="localize(gallery.items)"
    :scopes="localize(gallery.scopes)" :selected="gallery.selected" :actions="localize(gallery.actions)" @action="applyAction"
    @select="finish(editor.commands.applyBlockListPreset($event))">
    <QuireSpace v-if="kind === 'ordered'" gap="inline" :wrap="false" align="end" block>
      <QuireField :label="t('起始编号')" class="qk-layout-grow">
        <template #default="{ controlProps }">
          <QuireInputNumber v-bind="controlProps" v-model="start" :label="t('起始编号')" :min="1" :step="1" />
        </template>
      </QuireField>
      <QuireButton size="sm" :disabled="!gallery.canRestart || !Number.isInteger(Number(start)) || Number(start) < 1" @click="finish(editor.commands.restartBlockList(Number(start)))">{{ t("重新编号") }}</QuireButton>
    </QuireSpace>
  </EditorListPresetGallery>
</template>
