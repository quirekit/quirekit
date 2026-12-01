<script setup lang="ts">
import { QuireButton, QuireCheckbox, QuireIcon, QuireInput } from "@quirekit/ui/vue";
import { computed, ref } from "vue";
import type { QuireAiProviderModelInfo } from "../catalog";
import type { QuireAiProviderCheck } from "./types";

const props = defineProps<{
  /** Models currently kept. */
  readonly models: readonly QuireAiProviderModelInfo[];
  /** Latest model list request; its models are offered for ticking. */
  readonly check?: QuireAiProviderCheck | undefined;
  /** Host-kept keys are masks, so the provider cannot be asked for its list. */
  readonly managed: boolean;
}>();
const emit = defineEmits<{
  /** New list of kept models. */
  "update:models": [models: QuireAiProviderModelInfo[]];
  /** Asks the provider for its models. */
  fetch: [];
}>();

const filter = ref("");
const typed = ref("");
const offered = computed(() => props.check?.status === "connected" ? props.check.models : []);
/** Kept models first, then the rest of the provider's list, narrowed by the filter. */
const shown = computed(() => {
  const kept = new Set(props.models.map(model => model.id));
  const needle = filter.value.trim().toLowerCase();
  return [...props.models, ...offered.value.filter(model => !kept.has(model.id))]
    .filter(model => !needle || model.id.toLowerCase().includes(needle) || model.label?.toLowerCase().includes(needle));
});

/** @param model - Model in the list. @param checked - Whether to keep it. */
function toggle(model: QuireAiProviderModelInfo, checked: boolean): void {
  const kept = props.models.some(item => item.id === model.id);
  if (checked && !kept) emit("update:models", [...props.models, model]);
  else if (!checked && kept) emit("update:models", props.models.filter(item => item.id !== model.id));
}

/** Keeps the typed model id, for providers without a model list. */
function addTyped(): void {
  const id = typed.value.trim();
  if (id && !props.models.some(model => model.id === id)) emit("update:models", [...props.models, { id }]);
  typed.value = "";
}

/** @param tokens - Context window. @returns It written short. */
const short = (tokens: number | undefined) => tokens === undefined ? "" : tokens >= 1_000_000 ? `上下文 ${Number((tokens / 1_000_000).toFixed(1))}M` : `上下文 ${Math.round(tokens / 1000)}K`;
</script>

<template>
  <div class="qk-ai-model-catalog">
    <div class="qk-ai-model-catalog__head">
      <span class="qk-ai-model-catalog__title">模型</span>
      <span class="qk-ai-model-catalog__hint">勾选的模型会出现在模型菜单里</span>
      <QuireButton v-if="!managed" type="button" size="sm" variant="ghost" :busy="check?.status === 'testing'" @click="emit('fetch')">获取可用模型</QuireButton>
    </div>
    <QuireInput v-if="offered.length > 8" v-model="filter" size="sm" width="100%" placeholder="筛选模型" aria-label="筛选模型">
      <template #leading><QuireIcon name="search" :size="16" /></template>
    </QuireInput>
    <div v-if="shown.length" class="qk-ai-model-catalog__list" role="group" aria-label="模型">
      <QuireCheckbox v-for="model in shown" :key="model.id" size="sm" :label="model.id" v-bind="model.contextWindowTokens ? { description: short(model.contextWindowTokens) } : {}"
        :checked="models.some(item => item.id === model.id)" @update:checked="toggle(model, $event === true)" />
    </div>
    <p v-else class="qk-ai-model-catalog__empty">{{ managed ? '手动填写要使用的模型 ID。' : '点“获取可用模型”列出这个服务商的模型，或手动填写模型 ID。' }}</p>
    <form class="qk-ai-model-catalog__add" @submit.prevent="addTyped">
      <QuireInput v-model="typed" size="sm" width="240px" placeholder="模型 ID" aria-label="手动添加模型 ID" spellcheck="false" />
      <QuireButton type="submit" size="sm" variant="outline" color="neutral" :disabled="!typed.trim()">
        <template #leading><QuireIcon name="plus" :size="16" /></template>添加模型
      </QuireButton>
    </form>
  </div>
</template>

<style scoped>
.qk-ai-model-catalog { display: grid; gap: var(--qk-space-inline); }
.qk-ai-model-catalog__head { display: flex; align-items: center; gap: var(--qk-space-inline); }
.qk-ai-model-catalog__head > :last-child { margin-inline-start: auto; }
.qk-ai-model-catalog__title { font-size: var(--qk-type-compact-font-size); font-weight: 500; }
.qk-ai-model-catalog__hint, .qk-ai-model-catalog__empty { color: var(--qk-color-text-tertiary); font-size: var(--qk-type-helper-font-size); }
.qk-ai-model-catalog__list { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 16px; max-height: 196px; overflow-y: auto;
  padding: 12px 14px; border-radius: var(--qk-radius-group); background: var(--qk-color-surface-subtle); }
.qk-ai-model-catalog__empty { margin: 0; padding: 12px 14px; border-radius: var(--qk-radius-group); background: var(--qk-color-surface-subtle); }
.qk-ai-model-catalog__add { display: flex; gap: var(--qk-space-inline); }
</style>
