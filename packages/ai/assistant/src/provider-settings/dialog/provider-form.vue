<script setup lang="ts">
import { QuireButton, QuireCollapsible, QuireField, QuireIcon, QuireInput, QuireSelect, QuireTag, useQuireKitLocale } from "@quirekit/ui/vue";
import { computed, onBeforeUnmount, reactive, ref, watch } from "vue";
import { fetchQuireAiProviderModels, QuireAiProviderModelsError } from "../catalog";
import type { QuireAiProviderPlugin } from "../types";
import { loadProviderModels, prepareProviderAddress, providerFormError } from "./form";
import OpenWebUiConnection from "./open-webui-connection.vue";
import ModelCatalog from "./model-catalog.vue";
import type { QuireAiProviderCheck, QuireAiProviderEdit } from "./types";
import { useProviderText } from "./messages";
import { providerConnectionOptions } from "./model/presentation";
import "./styles.css";

const t = useProviderText();
const locale = useQuireKitLocale();

const props = defineProps<{
  /** Starting values; the form keeps its own copy. */
  readonly initial: QuireAiProviderEdit;
  /** Plugin the provider comes from, for its key page and sign-in. */
  readonly plugin?: QuireAiProviderPlugin | undefined;
  /** A custom address: name and address are asked for up front. */
  readonly custom?: boolean | undefined;
  /** Host-kept settings: no sign-in, key page or model list requests. */
  readonly managed: boolean;
  /** Document that owns the dialog, for sign-in windows and key pages. */
  readonly ownerDocument?: Document | undefined;
  /** Saving is in progress. */
  readonly busy: boolean;
  /** Save failure to show. */
  readonly error?: string | undefined;
  /** Fetch implementation for model lists. */
  readonly fetchModels?: typeof fetchQuireAiProviderModels | undefined;
}>();
const emit = defineEmits<{
  /** Saves the form; the check goes along so the list can show it. */
  submit: [edit: QuireAiProviderEdit, check: QuireAiProviderCheck | undefined];
  /** Leaves without saving. */
  cancel: [];
}>();

const edit = reactive<QuireAiProviderEdit>(copy(props.initial));
const web = computed(() => props.plugin?.id === "open-webui");
const extension = ref(false);
const check = ref<QuireAiProviderCheck>();
const signingIn = ref(false);
let generation = 0;

// Editing credentials invalidates any catalog or account operation for the previous connection.
watch(() => [edit.apiKey, edit.baseUrl, edit.protocol, edit.authScheme], () => {
  generation++;
  signingIn.value = false;
  check.value = undefined;
}, { flush: "sync" });

/** Clears credentials when switching servers or authentication modes. */
function resetAuth(): void {
  generation++;
  signingIn.value = false;
  problem.value = "";
  edit.apiKey = "";
  edit.sessionOnly = false;
  check.value = undefined;
}

/** @returns Whether the server is suitable for browser credentials. */
function prepare(): boolean {
  problem.value = prepareProviderAddress(edit, web.value, extension.value, locale.value);
  return !problem.value;
}

const problem = ref("");
const advancedTitle = computed(() => t("advanced"));
const advanced = ref(props.custom === true || props.initial.models.length === 0);
watch(() => props.initial, initial => {
  generation++;
  signingIn.value = false;
  extension.value = web.value && !props.managed && (!!initial.sessionOnly || (!initial.apiKey && !initial.baseUrl));
  Object.assign(edit, { sessionOnly: false }, copy(initial));
  check.value = undefined; problem.value = "";
  advanced.value = web.value || props.custom === true || initial.models.length === 0;
}, { immediate: true });

const options = computed(() => providerConnectionOptions(t));
onBeforeUnmount(() => { generation++; });

/** Asks the provider for its models, which also proves the address and key work. */
async function fetchModels(): Promise<void> {
  if (!prepare()) return;
  const current = ++generation;
  problem.value = "";
  signingIn.value = false;
  check.value = { status: "testing" };
  try {
    const models = await loadProviderModels(edit, props.fetchModels);
    if (current !== generation) return;
    if (extension.value) {
      const available = new Set(models.map(model => model.id));
      edit.models = edit.models.filter(model => available.has(model.id));
    }
    check.value = { status: "connected", models };
  } catch (error) {
    if (current !== generation) return;
    check.value = { status: "error", message: error instanceof QuireAiProviderModelsError ? error.localized(locale.value) : t("failed") };
  }
}

/** Signs in with the plugin's account flow; the issued key fills the key field. */
async function signIn(): Promise<void> {
  if (!props.plugin?.signIn || !props.ownerDocument || signingIn.value) return;
  const current = ++generation;
  signingIn.value = true; problem.value = ""; check.value = undefined;
  try {
    const result = await props.plugin.signIn({ ownerDocument: props.ownerDocument });
    if (current !== generation) return;
    edit.apiKey = result.apiKey;
    if (result.model && !edit.models.some(model => model.id === result.model)) edit.models = [{ id: result.model }, ...edit.models];
  } catch (error) {
    if (current !== generation) return;
    problem.value = error instanceof Error && error.message ? error.message : t("signInError", props.plugin.label);
  } finally { if (current === generation) signingIn.value = false; }
}

/** Checks the form in people's terms before it reaches settings validation. */
function submit(): void {
  problem.value = "";
  if (!prepare()) return;
  problem.value = providerFormError(edit, !!props.custom, extension.value, check.value, locale.value);
  if (problem.value) { advanced.value = true; return; }
  emit("submit", copy(edit), check.value);
}

/** @param url - Page where people create a key. */
function openKeyPage(url: string): void {
  (props.ownerDocument?.defaultView ?? window).open(url, "_blank", "noopener,noreferrer");
}

/** @param source - Form values. @returns An independent copy. */
function copy(source: QuireAiProviderEdit): QuireAiProviderEdit {
  return { ...source, models: source.models.map(model => ({ ...model })) };
}
</script>

<template>
  <div class="qk-ai-provider-form">
    <OpenWebUiConnection v-if="web" :address="edit.baseUrl" :extension="extension" :managed="managed"
      @address="resetAuth(); edit.baseUrl = $event; edit.models = []" @mode="resetAuth(); extension = $event" />
    <template v-if="custom">
      <QuireField v-slot="{ controlProps }" :label="t('serviceName')" width="100%">
        <QuireInput v-bind="controlProps" v-model="edit.label" width="100%" :placeholder="t('example')" spellcheck="false" />
      </QuireField>
      <QuireField v-slot="{ controlProps }" :label="t('apiUrl')" width="100%">
        <QuireInput v-bind="controlProps" v-model="edit.baseUrl" width="100%" placeholder="https://api.example.com/v1" spellcheck="false" />
      </QuireField>
    </template>
    <div v-if="plugin?.signIn && !managed && ownerDocument" class="qk-ai-provider-form__sign-in qk-layout-row">
      <QuireButton type="button" variant="outline" color="neutral" :busy="signingIn" @click="signIn">{{ t('signIn', plugin.label) }}</QuireButton>
      <span class="qk-ai-provider-form__hint">{{ t('signInHint') }}</span>
    </div>
    <QuireField v-if="!web || !extension" v-slot="{ controlProps }" :label="t('apiKey')" width="100%" v-bind="managed ? { description: t('keyHelp') } : {}">
      <QuireInput v-bind="controlProps" v-model="edit.apiKey" type="password" visibility-toggle width="100%" placeholder="sk-…" autocomplete="off" spellcheck="false" />
    </QuireField>
    <QuireButton v-if="!web && !extension && plugin?.keyUrl && !managed" type="button" size="sm" variant="link" class="qk-ai-provider-form__key-link" @click="openKeyPage(plugin.keyUrl)">
      {{ t('getKey', plugin.label) }}<template #trailing><QuireIcon name="externalLink" :size="16" /></template>
    </QuireButton>
    <p v-if="check?.status === 'connected'" class="qk-ai-provider-form__status qk-layout-row" data-tone="ok" role="status"><QuireIcon name="circleCheck" :size="16" />{{ t('found', check.models.length) }}</p>
    <p v-else-if="check?.status === 'error'" class="qk-ai-provider-form__status qk-layout-row" data-tone="error" role="alert"><QuireIcon name="circleAlert" :size="16" />{{ check.message }}</p>

    <ModelCatalog v-if="web && (!extension || check?.status === 'connected')" v-model:models="edit.models" :check="check"
      :managed="managed" :paired="extension" @fetch="fetchModels" />
    <QuireCollapsible v-else-if="!web" v-model:open="advanced" :title="advancedTitle" variant="plain" size="sm" indicator-placement="inline">
      <template #trigger>
        <span class="qk-ai-provider-form__summary qk-layout-row">
          <span class="qk-layout-fixed">{{ advancedTitle }}</span>
          <QuireTag v-if="edit.models[0]" variant="outline" truncate
            v-bind="edit.models.length > 1 ? { label: `${edit.models[0].id}, ${t('count', edit.models.length)}` } : {}">
            {{ edit.models[0].id }}
            <template v-if="edit.models.length > 1" #trailing>+{{ edit.models.length - 1 }}</template>
          </QuireTag>
        </span>
      </template>
      <div class="qk-ai-provider-form__advanced">
        <QuireField v-if="!custom" v-slot="{ controlProps }" :label="t('apiUrl')" width="100%">
          <QuireInput v-bind="controlProps" v-model="edit.baseUrl" width="100%" spellcheck="false" />
        </QuireField>
        <div class="qk-ai-provider-form__row qk-layout-form">
          <QuireField v-slot="{ controlProps }" :label="t('apiType')" width="100%">
            <QuireSelect v-bind="controlProps" :label="t('apiType')" :model-value="edit.protocol" :items="options.protocols" width="100%"
              @update:model-value="edit.protocol = $event as QuireAiProviderEdit['protocol']" />
          </QuireField>
          <QuireField v-slot="{ controlProps }" :label="t('authentication')" width="100%">
            <QuireSelect v-bind="controlProps" :label="t('authentication')" :model-value="edit.authScheme" :items="options.auths" width="100%"
              @update:model-value="edit.authScheme = $event as QuireAiProviderEdit['authScheme']" />
          </QuireField>
        </div>
        <ModelCatalog v-model:models="edit.models" :check="check" :managed="managed" @fetch="fetchModels" />
      </div>
    </QuireCollapsible>

    <p v-if="problem || error" class="qk-ai-provider-form__status qk-layout-row" data-tone="error" role="alert">{{ problem || error }}</p>
    <div class="qk-ai-provider-form__actions">
      <QuireButton type="button" variant="outline" color="neutral" :disabled="busy" @click="emit('cancel')">{{ t('cancel') }}</QuireButton>
      <QuireButton v-if="extension && check?.status !== 'connected'" type="button" color="primary" variant="solid"
        :busy="check?.status === 'testing'" :disabled="!edit.baseUrl.trim()" @click="fetchModels">{{ t('fetch') }}</QuireButton>
      <QuireButton v-else type="button" color="primary" variant="solid" :busy="busy" data-ai-provider-save @click="submit">{{ t('save') }}</QuireButton>
    </div>
  </div>
</template>
