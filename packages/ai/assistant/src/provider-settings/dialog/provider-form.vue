<script setup lang="ts">
import { QuireButton, QuireCollapsible, QuireField, QuireIcon, QuireInput, QuireSelect } from "@quirekit/ui/vue";
import { computed, reactive, ref, watch } from "vue";
import { fetchQuireAiProviderModels, QuireAiProviderModelsError } from "../catalog";
import type { QuireAiProviderPlugin } from "../types";
import ModelCatalog from "./model-catalog.vue";
import type { QuireAiProviderCheck, QuireAiProviderEdit } from "./types";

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
const check = ref<QuireAiProviderCheck>();
const problem = ref("");
const advanced = ref(props.custom === true || props.initial.models.length === 0);
const signingIn = ref(false);
watch(() => props.initial, initial => {
  Object.assign(edit, copy(initial));
  check.value = undefined; problem.value = "";
  advanced.value = props.custom === true || initial.models.length === 0;
});

const protocols = [
  { value: "openai-completions", label: "OpenAI 兼容" }, { value: "openai-responses", label: "OpenAI Responses" }, { value: "anthropic-messages", label: "Anthropic" }
];
const auths = [{ value: "bearer", label: "Authorization 请求头" }, { value: "x-api-key", label: "x-api-key 请求头" }, { value: "api-key", label: "api-key 请求头" }];
const summary = computed(() => edit.models.length === 0 ? "还没有模型" : `${edit.models[0]!.id}${edit.models.length > 1 ? ` 等 ${edit.models.length} 个模型` : ""}`);

/** Asks the provider for its models, which also proves the address and key work. */
async function fetchModels(): Promise<void> {
  check.value = { status: "testing" };
  try {
    const models = await (props.fetchModels ?? fetchQuireAiProviderModels)({ id: "check", protocol: edit.protocol, baseUrl: edit.baseUrl, authScheme: edit.authScheme,
      apiKey: edit.apiKey, model: "", providerLabel: edit.label, maxOutputTokens: 1_024, contextWindowTokens: 8_192, contextBudgetPercent: 70, thinkingLevel: "off" });
    check.value = { status: "connected", models };
  } catch (error) {
    check.value = { status: "error", message: error instanceof QuireAiProviderModelsError ? error.message : "连接失败。" };
  }
}

/** Signs in with the plugin's account flow; the issued key fills the key field. */
async function signIn(): Promise<void> {
  if (!props.plugin?.signIn || !props.ownerDocument || signingIn.value) return;
  signingIn.value = true; problem.value = "";
  try {
    const result = await props.plugin.signIn({ ownerDocument: props.ownerDocument });
    edit.apiKey = result.apiKey;
    if (result.model && !edit.models.some(model => model.id === result.model)) edit.models = [{ id: result.model }, ...edit.models];
  } catch (error) {
    problem.value = error instanceof Error && error.message ? error.message : `${props.plugin.label} 登录失败，请重试。`;
  } finally { signingIn.value = false; }
}

/** Checks the form in people's terms before it reaches settings validation. */
function submit(): void {
  problem.value = "";
  if (props.custom && edit.label.trim() === "") { problem.value = "请填写服务名称。"; return; }
  if (!/^https?:\/\/[^\s/]+/i.test(edit.baseUrl.trim())) { problem.value = "接口地址需要以 http:// 或 https:// 开头。"; advanced.value = true; return; }
  if (edit.models.length === 0) { problem.value = "至少选择一个模型：点“获取可用模型”后勾选，或手动填写模型 ID。"; advanced.value = true; return; }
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
    <template v-if="custom">
      <QuireField v-slot="{ controlProps }" label="服务名称" width="100%">
        <QuireInput v-bind="controlProps" v-model="edit.label" width="100%" placeholder="例如：公司网关" spellcheck="false" />
      </QuireField>
      <QuireField v-slot="{ controlProps }" label="接口地址" width="100%">
        <QuireInput v-bind="controlProps" v-model="edit.baseUrl" width="100%" placeholder="https://api.example.com/v1" spellcheck="false" />
      </QuireField>
    </template>
    <div v-if="plugin?.signIn && !managed && ownerDocument" class="qk-ai-provider-form__sign-in">
      <QuireButton type="button" variant="outline" color="neutral" :busy="signingIn" @click="signIn">用 {{ plugin.label }} 账号登录</QuireButton>
      <span class="qk-ai-provider-form__hint">登录后自动填入密钥，也可以直接填写</span>
    </div>
    <QuireField v-slot="{ controlProps }" label="API 密钥" width="100%" v-bind="managed ? { description: '保留掩码表示沿用已存密钥，清空表示不使用密钥。' } : {}">
      <QuireInput v-bind="controlProps" v-model="edit.apiKey" type="password" visibility-toggle width="100%" placeholder="sk-…" autocomplete="off" spellcheck="false" />
    </QuireField>
    <QuireButton v-if="plugin?.keyUrl && !managed" type="button" size="sm" variant="link" class="qk-ai-provider-form__key-link" @click="openKeyPage(plugin.keyUrl)">
      没有密钥？去 {{ plugin.label }} 创建<template #trailing><QuireIcon name="externalLink" :size="16" /></template>
    </QuireButton>
    <p v-if="check?.status === 'connected'" class="qk-ai-provider-form__status" data-tone="ok" role="status"><QuireIcon name="circleCheck" :size="16" />已连接，找到 {{ check.models.length }} 个模型</p>
    <p v-else-if="check?.status === 'error'" class="qk-ai-provider-form__status" data-tone="error" role="alert"><QuireIcon name="circleAlert" :size="16" />{{ check.message }}</p>

    <QuireCollapsible v-model:open="advanced" title="自定义设置" v-bind="advanced ? {} : { description: summary }" variant="plain" size="sm" indicator-placement="inline">
      <div class="qk-ai-provider-form__advanced">
        <QuireField v-if="!custom" v-slot="{ controlProps }" label="接口地址" width="100%">
          <QuireInput v-bind="controlProps" v-model="edit.baseUrl" width="100%" spellcheck="false" />
        </QuireField>
        <div class="qk-ai-provider-form__row">
          <QuireField v-slot="{ controlProps }" label="接口类型" width="100%">
            <QuireSelect v-bind="controlProps" label="接口类型" :model-value="edit.protocol" :items="protocols" width="100%"
              @update:model-value="edit.protocol = $event as QuireAiProviderEdit['protocol']" />
          </QuireField>
          <QuireField v-slot="{ controlProps }" label="密钥放在" width="100%">
            <QuireSelect v-bind="controlProps" label="密钥放在" :model-value="edit.authScheme" :items="auths" width="100%"
              @update:model-value="edit.authScheme = $event as QuireAiProviderEdit['authScheme']" />
          </QuireField>
        </div>
        <ModelCatalog v-model:models="edit.models" :check="check" :managed="managed" @fetch="fetchModels" />
      </div>
    </QuireCollapsible>

    <p v-if="problem || error" class="qk-ai-provider-form__status" data-tone="error" role="alert">{{ problem || error }}</p>
    <div class="qk-ai-provider-form__actions">
      <QuireButton type="button" variant="outline" color="neutral" :disabled="busy" @click="emit('cancel')">取消</QuireButton>
      <QuireButton type="button" color="primary" variant="solid" :busy="busy" data-ai-provider-save @click="submit">保存</QuireButton>
    </div>
  </div>
</template>

<style scoped>
.qk-ai-provider-form { display: flex; flex-direction: column; gap: 14px; }
.qk-ai-provider-form__sign-in { display: flex; align-items: center; gap: var(--qk-space-inline); flex-wrap: wrap; }
.qk-ai-provider-form__hint { color: var(--qk-color-text-tertiary); font-size: var(--qk-type-helper-font-size); }
.qk-ai-provider-form__key-link { align-self: flex-start; margin-top: -8px; }
.qk-ai-provider-form__status { display: flex; align-items: center; gap: 6px; margin: -6px 0 0; font-size: var(--qk-type-helper-font-size); }
.qk-ai-provider-form__status[data-tone="ok"] { color: var(--qk-color-success-text); }
.qk-ai-provider-form__status[data-tone="error"] { color: var(--qk-color-danger-text); }
.qk-ai-provider-form__advanced { display: flex; flex-direction: column; gap: 14px; padding-top: 12px; }
.qk-ai-provider-form__row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.qk-ai-provider-form__actions { display: flex; justify-content: flex-end; gap: var(--qk-space-inline); }
</style>
