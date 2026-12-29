<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { onMounted, ref, shallowRef, watch } from "vue";
import { QuireButton, QuireIcon, QuireIconButton, QuireInput } from "@quirekit/ui/vue";
import { createFlowSearch, emptyFlowSearch, flowSearchHint } from "../../ui/navigation/search";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import "./styles.css";

const { t, failure, locale } = useFlowMessages();
const props = defineProps<{ /** Live neutral navigation owner. */ editor: FlowchartEditor }>();
const emit = defineEmits<{ /** Dismisses the panel and restores canvas focus. */ close: [] }>();
const root = ref<HTMLElement>(), result = shallowRef(emptyFlowSearch);
let search: ReturnType<typeof createFlowSearch>;
watch(() => props.editor, (editor, _, cleanup) => {
  const query = result.value.query;
  search = createFlowSearch(editor, state => { result.value = state; });
  search.query(query);
  cleanup(search.dispose);
}, { immediate: true });
onMounted(() => root.value?.querySelector("input")?.focus());
</script>
<template>
  <section ref="root" class="qk-flow-navigation qk-flow-search" :aria-label="t('查找图形')" @keydown="search.key($event, () => emit('close'))">
    <header><strong>{{ t('查找图形') }}</strong><QuireIconButton inline class="qk-panel-close" :label="t('关闭查找')" @click="emit('close')"><QuireIcon name="close" /></QuireIconButton></header>
    <QuireInput :model-value="result.query" @update:model-value="search.query($event)" :aria-label="t('查找画布文字')" :placeholder="t('图形文字、字段或类成员')" :maxlength="1000" />
    <p class="qk-flow-navigation__hint" role="status">{{ flowSearchHint(result, locale) }}</p>
    <div class="qk-flow-search__results">
      <QuireButton v-for="hit in result.items" :key="hit.id" variant="ghost" class="qk-flow-search__result" :aria-label="t('定位：{title}', { title: hit.title })" @click="search.locate(hit.id)"><span><strong>{{ hit.title }}</strong><small>{{ hit.preview }}</small></span></QuireButton>
    </div>
    <p v-if="result.error" role="alert">{{ failure(result.error) }}</p>
  </section>
</template>
