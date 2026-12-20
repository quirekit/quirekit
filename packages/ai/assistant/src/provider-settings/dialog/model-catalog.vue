<script setup lang="ts">
import { QuireButton, QuireCheckbox, QuireIcon, QuireInput } from "@quirekit/ui/vue";
import { computed, ref } from "vue";
import type { QuireAiProviderModelInfo } from "../catalog";
import type { QuireAiProviderCheck } from "./types";
import { useProviderText } from "./messages";
import "./styles.css";

const t = useProviderText();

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
const short = (tokens: number | undefined) => tokens === undefined ? "" : tokens >= 1_000_000 ? `${t("context")} ${Number((tokens / 1_000_000).toFixed(1))}M` : `${t("context")} ${Math.round(tokens / 1000)}K`;
</script>

<template>
  <div class="qk-ai-model-catalog qk-layout-field">
    <div class="qk-ai-model-catalog__head qk-layout-row">
      <span class="qk-ai-model-catalog__title">{{ t('models') }}</span>
      <span class="qk-ai-model-catalog__hint">{{ t('modelsHint') }}</span>
      <QuireButton v-if="!managed" type="button" size="sm" variant="ghost" :busy="check?.status === 'testing'" @click="emit('fetch')">{{ t('fetch') }}</QuireButton>
    </div>
    <QuireInput v-if="offered.length > 8" v-model="filter" size="sm" width="100%" :placeholder="t('filter')" :aria-label="t('filter')">
      <template #leading><QuireIcon name="search" :size="16" /></template>
    </QuireInput>
    <div v-if="shown.length" class="qk-ai-model-catalog__list" role="group" :aria-label="t('models')">
      <QuireCheckbox v-for="model in shown" :key="model.id" size="sm" :label="model.id" v-bind="model.contextWindowTokens ? { description: short(model.contextWindowTokens) } : {}"
        :checked="models.some(item => item.id === model.id)" @update:checked="toggle(model, $event === true)" />
    </div>
    <p v-else class="qk-ai-model-catalog__empty">{{ managed ? t('manual') : t('empty') }}</p>
    <form class="qk-ai-model-catalog__add" @submit.prevent="addTyped">
      <QuireInput v-model="typed" size="sm" width="min(100%, 240px)" :placeholder="t('modelId')" :aria-label="t('enterId')" spellcheck="false" />
      <QuireButton type="submit" size="sm" variant="outline" color="neutral" :disabled="!typed.trim()">
        <template #leading><QuireIcon name="plus" :size="16" /></template>{{ t('addModel') }}
      </QuireButton>
    </form>
  </div>
</template>
