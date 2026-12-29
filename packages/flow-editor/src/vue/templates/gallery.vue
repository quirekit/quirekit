<script setup lang="ts">
import { useFlowMessages } from "../messages";
import { computed, ref, watch } from "vue";
import { QuirePresetGallery, QuireSelect, QuireEmptyState, QuireButton, QuireDialogContent, QuireIcon, QuireInput } from "@quirekit/ui/vue";
import type { QuireKitTheme } from "@quirekit/ui";
import type { FlowchartTemplateCategory, FlowchartTemplateId } from "../../templates/types";
import { flowTemplateCategories as categories, filterFlowTemplates, localizedFlowchartTemplates } from "../../templates/catalog";
import { useTemplatePreviews } from "./previews";
import "./styles.css";

const { t, locale } = useFlowMessages();
const props = defineProps<{ theme: QuireKitTheme; disabled: boolean }>();
const emit = defineEmits<{ apply: [id: FlowchartTemplateId]; close: [] }>();
const mount = ref<HTMLElement>(), query = ref(""), category = ref<FlowchartTemplateCategory | "all">("all"), selected = ref<FlowchartTemplateId | undefined>("blank"), enlarged = ref(false);
const { urls, loading, error, retry } = useTemplatePreviews(mount, () => props.theme, () => locale.value);
const categoryItems = computed(() => categories.map(item => ({ value: item.id, label: t(item.label) })));
/** @param id - Selected localized template category. */
function filterCategory(id: string | null | undefined): void {
  category.value = categories.find(item => item.id === id)?.id ?? "all";
}
const catalog = computed(() => localizedFlowchartTemplates(locale.value));
const templates = computed(() => filterFlowTemplates(locale.value, category.value, query.value));
const choice = computed(() => catalog.value.find(item => item.id === selected.value));
watch(templates, items => { if (!items.some(item => item.id === selected.value)) selected.value = items[0]?.id; });
const presets = computed(() => templates.value.map(({ id, label, description }) => ({ value: id, label, description })));

/** @param value - Identifier in the currently visible category. */
function choose(value: string): void {
  selected.value = templates.value.find(item => item.id === value)?.id;
}

/** @param event - A double click on a card confirms the preceding selection. */
function confirmCard(event: MouseEvent): void {
  if (!props.disabled && choice.value && (event.target as Element).closest('[role="option"]')) emit("apply", choice.value.id);
}
</script>

<template>
  <QuireDialogContent :title="t('选择图表模板')" :description="t('流程、组织、关系与分析，选择一个起点继续编辑。')" size="large" :width="1100" class="qk-flow-templates">
    <div v-show="!enlarged" class="qk-flow-templates__filters">
      <QuireSelect :label="t('模板分类')" :items="categoryItems" :model-value="category" width="150px" @update:model-value="filterCategory" />
      <QuireInput v-model="query" :aria-label="t('搜索模板')" :placeholder="t('搜索模板')" clearable width="220px" />
    </div>
    <div v-show="!enlarged" class="qk-flow-templates__body">
      <div class="qk-flow-templates__catalog">
        <QuirePresetGallery :label="t('模板列表')" hide-label :items="presets" :model-value="selected ?? null"
          min-item-width="min(240px, 46%)" max-height="none" reserve-columns @select="choose" @dblclick="confirmCard">
          <template #preview="{ item }">
            <span class="qk-flow-templates__thumbnail" aria-hidden="true">
              <QuireIcon v-if="item.value === 'blank'" name="plus" :size="24" />
              <img v-else-if="urls[item.value as FlowchartTemplateId]" :src="urls[item.value as FlowchartTemplateId]" alt="" />
              <span v-else>{{ loading ? t('生成预览…') : t('预览暂不可用') }}</span>
            </span>
          </template>
          <template #empty><QuireEmptyState role="status" :title="t('没有匹配的模板，试试其他关键词。')" /></template>
        </QuirePresetGallery>
      </div>
    </div>
    <figure v-if="enlarged && selected && choice" class="qk-flow-templates__enlarged">
      <img :src="urls[selected]" :alt="t('{label}放大预览', { label: choice.label })" />
      <figcaption>{{ choice.label }} · {{ choice.description }}</figcaption>
    </figure>
    <div ref="mount" class="qk-flow-templates__renderer" aria-hidden="true" inert></div>
    <template #status>
      <span v-if="error" role="alert">{{ t('预览加载失败。') }}<QuireButton size="xs" variant="ghost" @click="retry">{{ t('重新加载') }}</QuireButton></span>
      <span v-else class="qk-flow-templates__note">{{ t('使用模板将替换当前画布，可通过撤销恢复。') }}</span>
    </template>
    <template #footer>
      <QuireButton variant="ghost" :disabled="!selected || selected === 'blank' || !urls[selected]" @click="enlarged = !enlarged">{{ enlarged ? t('返回模板') : t('放大预览') }}</QuireButton>
      <QuireButton variant="outline" @click="emit('close')">{{ t('取消') }}</QuireButton>
      <QuireButton variant="solid" color="primary" :disabled="disabled || !selected" @click="selected && emit('apply', selected)">{{ t('使用模板') }}</QuireButton>
    </template>
  </QuireDialogContent>
</template>
