<script setup lang="ts">
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, shallowRef } from "vue";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import { QuirePresetGallery, QuireButton, QuireInput, QuireIconButton, QuireIcon, QuireField } from "@quirekit/ui/vue";
import type { RichContentRequest } from "../../rich-content/types";
import { initialBlockTemplates, blockTemplateGallery, updateBlockTemplates, blockTemplateSubmit } from "../../templates/session";

const { t } = useBlockLocale();
const props=defineProps<{/** Owner. */ editor:Editor;/** Captured insertion. */ request:RichContentRequest;/** Commit feedback. */ error:string}>();
const emit=defineEmits<{save:[content:readonly QuireJSONContent[]];close:[]}>();
const state = shallowRef(initialBlockTemplates(props.editor));
const gallery = computed(() => blockTemplateGallery(props.editor,state.value,t));
const name = ref<string>();
/** @param selected - The active recipe in the catalog. */
function select(selected: string | null): void {
  state.value = {...state.value, selected};
}
/** @param remove - Local identity to delete, omitted when saving the captured selection. */
function persist(remove?: string): void {
  const action = remove ? {remove} : {save:name.value ?? ""};
  state.value = updateBlockTemplates(props.editor,props.request,state.value,action);
  if (!state.value.error && !remove) name.value = undefined;
}
/** Insert an independent copy only when supported by the installed schema. */
function insert(): void {
  const content = gallery.value.content();
  if (content) emit("save",content);
}
</script>
<template>
  <EditorToolDialog open :restore-focus="false" @update:open="!$event && emit('close')"
    :title="t('块模板')" size="medium" :error-text="t(error || state.error)">
    <QuirePresetGallery :model-value="state.selected" :items="gallery.items" :label="t('选择模板')" :max-columns="2"
      min-item-width="180px" @update:model-value="select">
      <template #preview="{item}">
        <div class="qk-rich-template-preview">
          <span v-for="(line,index) in gallery.byId.get(item.value)?.lines" :key="index">{{ line }}</span>
        </div>
      </template>
      <template #actions="{item}">
        <QuireIconButton v-if="gallery.byId.get(item.value)?.custom" :label="t('删除模板：{name}', { name: item.label })"
          variant="ghost" @click="persist(item.value)"><QuireIcon name="trash" /></QuireIconButton>
      </template>
    </QuirePresetGallery>
    <div v-if="name !== undefined" class="qk-rich-form-row">
      <QuireField :label="t('模板名称')">
        <template #default="{controlProps}">
          <QuireInput v-bind="controlProps" v-model="name" width="100%" @keydown="blockTemplateSubmit($event,name) && persist()" />
        </template>
      </QuireField>
      <QuireButton :disabled="!name.trim()" variant="soft" @click="persist()">{{ t("保存模板") }}</QuireButton>
    </div>
    <QuireButton v-else :disabled="!state.storage" variant="text" @click="name=''">
      <template #leading><QuireIcon name="plus" /></template>{{ t("将当前块存为模板") }}
    </QuireButton>
    <template #footer>
      <QuireButton variant="text" @click="emit('close')">{{ t("取消") }}</QuireButton>
      <QuireButton variant="solid" color="primary" :disabled="!gallery.canInsert" @click="insert">{{ t("插入模板") }}</QuireButton>
    </template>
  </EditorToolDialog>
</template>
