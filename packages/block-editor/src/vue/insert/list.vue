<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, ref, nextTick } from "vue";
import type { Editor } from "@quirekit/core";
import type { BlockSlotRef } from "@quirekit/extensions";
import { QuireMenuGroup, QuireMenuItem, QuireMenuSubmenu, QuireIcon, QuireScrollArea, QuireTableSizePicker, type QuireTableSize } from "@quirekit/ui/vue";
import { blockTablePickerLabels, groupBlockInsertItems } from "../../ui/insert/layout";
import { blockInsertItems } from "../../ui/insert/catalog";
import { insertBlockContent, insertBlockTableAt, insertAtBlockSlot, isDeferredBlockInsert } from "../../ui/insert/execute";

const { t, locale } = useBlockLocale();

const props = withDefaults(defineProps<{
  /** Canonical document session. */ editor: Editor;
  /** Captured adjacent slot; omitted for the current selection. */ destination?: BlockSlotRef | undefined;
  /** Search text owned by the standalone picker; submenus show the full directory. */ query?: string;
}>(), { query: "" });
const emit = defineEmits<{ close: [] }>();
const table = ref(false);
const error = ref("");
const catalog = computed(() => blockInsertItems(props.editor, props.query, !!props.destination, locale.value));
const groups = computed(() => groupBlockInsertItems(catalog.value));
const labels = computed(() => blockTablePickerLabels(locale.value));
/** @param id - Installed command chosen by the user. */
async function choose(id: string): Promise<void> {
  const accepted = props.destination ? insertAtBlockSlot(props.editor, props.destination, id) : insertBlockContent(props.editor, id);
  if (accepted) {
    emit("close");
    if (!isDeferredBlockInsert(id)) { await nextTick(); props.editor.commands.focus(); }
  } else error.value = "插入位置已变化，请重新打开菜单";
}
/** @param size - Validated tuple from the shared Classic/Block picker. */
async function insertTable(size: QuireTableSize): Promise<void> {
  const accepted = insertBlockTableAt(props.editor, size, props.destination);
  if (accepted) { emit("close"); await nextTick(); props.editor.commands.focus(); }
  else error.value = "当前位置无法插入表格";
}
</script>
<template>
  <QuireScrollArea scrollbar-visibility="always" viewport-class="qk-block-insert-viewport">
    <QuireMenuGroup v-for="group in groups" :key="group.label" :label="t(group.label)">
      <template v-for="item in group.items" :key="item.id">
        <QuireMenuSubmenu content-class="qk-layout-picker-menu" v-if="item.id === 'table'" v-model:open="table" width="auto">
          <template #leading><QuireIcon :name="item.icon" /></template>
          <template #trigger>{{ t(item.label) }}</template>
          <QuireTableSizePicker v-if="table" :labels="labels" :error="t(error)" @select="insertTable" @cancel="table = false" />
        </QuireMenuSubmenu>
        <QuireMenuItem v-else :value="item.id" :close-on-select="false" @select="choose(item.id)"><template #leading><QuireIcon :name="item.icon" /></template>{{ t(item.label) }}</QuireMenuItem>
      </template>
    </QuireMenuGroup>
    <p v-if="!catalog.length" role="status" class="qk-type-helper qk-block-insert-message">{{ t("没有匹配的内容块") }}</p>
    <p v-if="error" role="status" class="qk-type-helper qk-block-insert-message">{{ t(error) }}</p>
  </QuireScrollArea>
</template>
