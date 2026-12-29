<script setup lang="ts">
import { ref, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import { QuireButton } from "@quirekit/ui/vue";
import { EditorUIFileMenu, EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { useBlockLocale } from "../localization/use-locale";
import { blockFileMenu } from "../../ui/files/menu";
import { createBlockFileSession } from "../../ui/files/session";
import type { BlockFileState } from "../../ui/files/types";

const { t, locale } = useBlockLocale();
const props = defineProps<{ editor: Editor; title: string; editable: boolean }>();
const emit = defineEmits<{ title: [title: string]; feedback: [message: string] }>();
const input = ref<HTMLInputElement>();
const state = shallowRef<BlockFileState>({busy:false});
const session = createBlockFileSession(() => ({
  ...props, input:input.value, rename:value => emit("title",value), feedback:message => emit("feedback",message)
}), value => state.value = value);
</script>
<template>
  <EditorUIFileMenu :label="t('文件')" :back-label="t('返回文件菜单')" :items="blockFileMenu(locale,editable,state.busy)" @select="session.select" />
  <input ref="input" hidden type="file" @change="session.choose" />
  <EditorToolDialog v-if="state.pending" open size="small" :title="t('替换当前正文？')" @update:open="!$event && session.cancel()">
    <p>{{ t("将使用「{name}」替换当前正文。可以撤销正文替换。", { name:state.pending.name }) }}</p>
    <p v-if="state.pending.backup">{{ t("备份中的标题也会替换当前标题。") }}</p>
    <template #footer>
      <QuireButton variant="text" @click="session.cancel">{{ t("取消") }}</QuireButton>
      <QuireButton variant="solid" color="primary" :disabled="!editable" @click="session.confirm">{{ t("替换正文") }}</QuireButton>
    </template>
  </EditorToolDialog>
</template>
