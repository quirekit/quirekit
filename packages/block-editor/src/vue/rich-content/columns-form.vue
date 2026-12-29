<script setup lang="ts">
import { EditorToolDialog } from "@quirekit/editor-ui/vue/workspace";
import { useBlockLocale } from "../localization/use-locale";
import { ref } from "vue";
import type { Editor, QuireJSONContent } from "@quirekit/core";
import { QuirePresetGallery, QuireButton } from "@quirekit/ui/vue";
import type { RichContentRequest } from "../../rich-content/types";
import { blockColumnPresets as presets, initialBlockColumns, commitBlockColumns } from "../../ui/insert/drafts";

const { t, localize } = useBlockLocale();
const props=defineProps<{/** Owner. */ editor:Editor;/** Captured source. */ request:RichContentRequest;/** Source rejection. */ error:string}>();
const emit=defineEmits<{save:[content:readonly QuireJSONContent[]];close:[]}>();
const value = ref(initialBlockColumns(props.request));
const failure = ref("");
/** Applies the common model through the current insertion owner. */
function save(): void {
  failure.value = commitBlockColumns(props.editor,props.request,value.value,content => emit("save",content),() => emit("close"));
}
</script>
<template>
  <EditorToolDialog open :restore-focus="false" @update:open="!$event&&emit('close')"
    :title="t('分栏布局')" size="mini" height="auto" :error-text="t(error||failure)">
      <QuirePresetGallery v-model="value" :items="localize(presets)" :label="t('栏数与比例')" :max-columns="3" min-item-width="96px">
        <template #preview="{item}"><div class="qk-rich-column-preview"><i v-for="(width,i) in presets.find(p=>p.value===item.value)!.widths" :key="i" :style="{flex:width}" /></div></template>
      </QuirePresetGallery>
      <p class="qk-rich-help">{{ t("内容可以直接编辑；拖动栏间分隔线调整宽度。减少栏数会合并内容。") }}</p>
      <template #footer><QuireButton variant="text" @click="emit('close')">{{ t("取消") }}</QuireButton><QuireButton variant="solid" color="primary" @click="save">{{request.node?t('应用'):t('插入分栏')}}</QuireButton></template>
  </EditorToolDialog>
</template>
