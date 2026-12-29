<script setup lang="ts">
import { QuireButton, QuireCheckbox, QuireIcon, QuireInput } from "@quirekit/ui/vue";
import { computed, ref } from "vue";
import type { QuireAiProviderModelInfo } from "../catalog";
import type { QuireAiProviderCheck } from "./types";
import { useProviderText } from "./messages";
import { providerModelCatalog, providerModelContext, toggleProviderModel } from "./model/catalog";
import "./styles.css";

const t = useProviderText();

const props = defineProps<{
  /** Models currently kept. */
  readonly models: readonly QuireAiProviderModelInfo[];
  /** Latest model list request; its models are offered for ticking. */
  readonly check?: QuireAiProviderCheck | undefined;
  /** Host-kept keys are masks, so the provider cannot be asked for its list. */
  readonly managed: boolean;
  /** Paired sessions can select only models returned by the server. */
  readonly paired?: boolean;
}>();
const emit = defineEmits<{
  /** New list of kept models. */
  "update:models": [models: QuireAiProviderModelInfo[]];
  /** Asks the provider for its models. */
  fetch: [];
}>();

const filter = ref("");
const typed = ref("");
const catalog = computed(() => providerModelCatalog(props.models, props.check, filter.value));

/** @param model - Model in the list. @param checked - Whether to keep it. */
function toggle(model: QuireAiProviderModelInfo, checked: boolean): void {
  const next = toggleProviderModel(props.models, model, checked);
  if (next) emit("update:models", next);
}

/** Keeps the typed model id, for providers without a model list. */
function addTyped(): void {
  toggle({ id: typed.value.trim() }, true);
  typed.value = "";
}
</script>

<template>
  <div class="qk-ai-model-catalog qk-layout-field">
    <div class="qk-ai-model-catalog__head qk-layout-row">
      <span class="qk-ai-model-catalog__title">{{ t('models') }}</span>
      <span class="qk-ai-model-catalog__hint">{{ t('modelsHint') }}</span>
      <QuireButton v-if="!managed" type="button" size="sm" variant="ghost" :busy="check?.status === 'testing'" @click="emit('fetch')">{{ t('fetch') }}</QuireButton>
    </div>
    <QuireInput v-if="catalog.searchable" v-model="filter" size="sm" width="100%" :placeholder="t('filter')" :aria-label="t('filter')">
      <template #leading><QuireIcon name="search" :size="16" /></template>
    </QuireInput>
    <div v-if="catalog.shown.length" class="qk-ai-model-catalog__list" role="group" :aria-label="t('models')">
      <QuireCheckbox v-for="model in catalog.shown" :key="model.id" size="sm" :label="model.id" v-bind="model.contextWindowTokens ? { description: providerModelContext(model.contextWindowTokens, t('context')) } : {}"
        :checked="models.some(item => item.id === model.id)" @update:checked="toggle(model, $event === true)" />
    </div>
    <p v-else class="qk-ai-model-catalog__empty">{{ paired ? t('noModels') : managed ? t('manual') : t('empty') }}</p>
    <form v-if="!paired" class="qk-ai-model-catalog__add" @submit.prevent="addTyped">
      <QuireInput v-model="typed" size="sm" width="min(100%, 240px)" :placeholder="t('modelId')" :aria-label="t('enterId')" spellcheck="false" />
      <QuireButton type="submit" size="sm" variant="outline" color="neutral" :disabled="!typed.trim()">
        <template #leading><QuireIcon name="plus" :size="16" /></template>{{ t('addModel') }}
      </QuireButton>
    </form>
  </div>
</template>
