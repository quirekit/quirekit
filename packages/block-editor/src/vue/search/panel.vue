<script setup lang="ts">
import { useBlockLocale } from "../localization/use-locale";
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from "vue";
import type { Editor } from "@quirekit/core";
import { createBlockSearch } from "../../ui/toolbar/search";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput, QuireToggleGroup } from "@quirekit/ui/vue";

const { t } = useBlockLocale();

const props = defineProps<{ editor: Editor; editable: boolean; replace: boolean }>();
const panel = ref<HTMLElement>();
const task = createBlockSearch(props.editor);
const query = ref(task.query);
const replacement = ref("");
const options = ref<string[]>([]);
const limited = computed(() => options.value.includes("selection"));
const snapshot = shallowRef(task.snapshot());
const choices = computed(() => [
  { value: "case", label: t("区分大小写") },
  { value: "word", label: t("全字匹配") },
  ...(snapshot.value.scoped || limited.value ? [{ value: "selection", label: t("选区内查找") }] : [])
]);
const result = computed(() => snapshot.value.count ? `${snapshot.value.activeIndex + 1} / ${snapshot.value.count}` : "无匹配结果");
/** Refresh highlights from the controlled panel fields. */
function search(): void { task.search(query.value, options.value); }
/** @param event - Panel-owned keyboard input. */
function keydown(event: KeyboardEvent): void {
  if (event.isComposing) return;
  if (event.key === "Enter" && (event.target as HTMLElement).tagName === "INPUT") {
    event.preventDefault();
    if (event.shiftKey) props.editor.commands.findPrevious();
    else props.editor.commands.findNext();
  }
}
const unsubscribe = task.subscribe(value => { snapshot.value = value; });
watch([query, options], search);
watch(() => !snapshot.value.scoped, missing => { if (missing && limited.value) props.editor.commands.clearSearch(); });
onMounted(() => { search(); panel.value?.querySelector("input")?.focus(); });
onBeforeUnmount(unsubscribe);
</script>

<template>
  <div ref="panel" class="qk-block-search" @keydown="keydown">
    <QuireInput v-model="query" :aria-label="t('查找内容')" :placeholder="t('查找文档内容')" width="100%" />
    <QuireInput v-if="replace" v-model="replacement" :aria-label="t('替换内容')" :placeholder="t('替换为（留空可删除）')" width="100%" :disabled="!editable" />
    <QuireToggleGroup v-model="options" :items="choices" :label="t('查找替换')" size="xs" multiple />
    <div class="qk-block-search__row">
      <span role="status" class="qk-block-search__count">{{ t(result) }}</span>
      <QuireIconButton :label="t('上一个匹配')" size="sm" variant="ghost" :disabled="!snapshot.count" @click="editor.commands.findPrevious()"><QuireIcon name="chevronUp" /></QuireIconButton>
      <QuireIconButton :label="t('下一个匹配')" size="sm" variant="ghost" :disabled="!snapshot.count" @click="editor.commands.findNext()"><QuireIcon name="chevronDown" /></QuireIconButton>
    </div>
    <div v-if="replace" class="qk-block-search__row qk-block-search__actions">
      <QuireButton size="sm" variant="soft" :disabled="!editable || !snapshot.count" @click="task.replace(replacement, false)">{{ t("替换") }}</QuireButton>
      <QuireButton size="sm" variant="soft" :disabled="!editable || !snapshot.count" @click="task.replace(replacement, true)">{{ t("全部替换") }}</QuireButton>
    </div>
    <p v-if="snapshot.lastReplaceAll" role="status" class="qk-type-helper">{{ t("已替换 {count} 处，跳过 {skipped} 处", { count: snapshot.lastReplaceAll.replaced, skipped: snapshot.lastReplaceAll.skipped }) }}</p>
  </div>
</template>
