<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { onBeforeUnmount, shallowRef } from "vue";
import type { QuireEditor } from "@quirekit/core";
import { DataViewInline } from "@quirekit/data-view-editor/vue";
import { bindBlockDataViews } from "../../data-view/inline/host";
import type { BlockDataViewEntry } from "../../data-view/inline/types";

const { t } = useBlockLocale();

const props = defineProps<{ /** Document owner mounted by the parent product shell. */ editor: QuireEditor }>();
const entries = shallowRef<readonly BlockDataViewEntry[]>([]);
const release = bindBlockDataViews(props.editor, next => { entries.value = next; });
onBeforeUnmount(release);
</script>

<template>
  <Teleport v-for="entry in entries" :key="entry.key" :to="entry.surface.dom">
    <DataViewInline v-if="entry.state.value" :value="entry.state.value" :read-only="entry.state.readOnly"
      :commit="entry.state.commit" :undo="entry.state.undo" :redo="entry.state.redo" />
    <p v-else role="status">{{ t("多维表格格式暂不支持，原始数据已保留。") }}</p>
  </Teleport>
</template>
