<script setup lang="ts">
import { defaultTheme, quireIconRegistry, type QuireKitTheme } from "@quirekit/ui";
import { QuireDialogContent, QuireDialogRoot, QuireIconProvider, QuireLocaleProvider, QuireThemeProvider } from "@quirekit/ui/vue";
import type { AiChatLocale } from "@quirekit/ai-chat";
import { computed, ref } from "vue";
import type { fetchQuireAiProviderModels } from "../catalog";
import { quireAiBuiltinProviders } from "../providers";
import type { QuireAiProviderPlugin, QuireAiProviderSettingsDraft } from "../types";
import ModelsPage from "./models-page.vue";
import "./styles.css";

const props = defineProps<{
  /** Dialog visibility owned by the controller. */
  readonly state: {
    /** Whether the dialog is open. */
    readonly open: boolean;
    /** Current editor theme, including product-specific colors. */
    readonly theme?: QuireKitTheme;
    /** Current editor language. */
    readonly locale?: AiChatLocale;
  };
  /** Settings loaded when the page started. */
  readonly initialDraft: QuireAiProviderSettingsDraft;
  /** Host-kept settings: a team's models or one person's own. */
  readonly managed?: "team" | "personal" | undefined;
  /** Host's own sentence on where the models work and how keys are kept. */
  readonly description?: string | undefined;
  /** Provider plugins offered for adding; the built-in ones when omitted. */
  readonly providers?: readonly QuireAiProviderPlugin[] | undefined;
  /** Document that owns the dialog, for sign-in windows and key pages. */
  readonly ownerDocument?: Document | undefined;
  /** Validates and stores complete settings; resolves with what was stored, rejects with a sentence to show. */
  readonly save: (draft: QuireAiProviderSettingsDraft) => Promise<QuireAiProviderSettingsDraft>;
  /** Fetch implementation for model lists. */
  readonly fetchModels?: typeof fetchQuireAiProviderModels | undefined;
}>();
const emit = defineEmits<{
  /** Asks to close the dialog. */
  close: [];
}>();

const current = ref(props.initialDraft);
const english = computed(() => props.state.locale === "en");
const plugins = computed(() => {
  const available = props.providers ?? quireAiBuiltinProviders;
  if (!english.value) return available;
  return available.map(plugin => plugin.englishLabel ? { ...plugin, label: plugin.englishLabel } : plugin);
});
const title = computed(() => {
  if (props.managed === "team") return english.value ? "Team AI models" : "团队 AI 模型";
  if (props.managed === "personal") return english.value ? "Personal AI models" : "个人 AI 模型";
  return english.value ? "Model settings" : "模型设置";
});
const description = computed(() => {
  if (props.description !== undefined) return props.description;
  if (props.managed === "team") return english.value
    ? "Administrators configure models for the team. Keys are stored on the server."
    : "由管理员统一配置，成员无需设置。密钥保存在服务端。";
  if (props.managed === "personal") return english.value
    ? "Configure models for this device. Keys are stored in your system keychain."
    : "为本机配置模型，密钥保存在系统钥匙串。";
  return undefined;
});

/** @param draft - Settings to store; the page shows them once stored. */
async function save(draft: QuireAiProviderSettingsDraft): Promise<void> {
  current.value = await props.save(draft);
}
</script>

<template>
  <QuireThemeProvider :theme="state.theme ?? defaultTheme">
    <QuireLocaleProvider :locale="state.locale ?? 'zh-CN'">
      <QuireIconProvider :registry="quireIconRegistry">
        <QuireDialogRoot :open="state.open" @update:open="!$event && emit('close')">
          <QuireDialogContent :title="title" size="medium" :width="560" height="auto" class="qk-ai-settings" data-ai-provider-settings-dialog="true">
            <ModelsPage :draft="current" :plugins="plugins" :managed="managed !== undefined"
              :description="description" :owner-document="ownerDocument" :save="save" :fetch-models="fetchModels" />
          </QuireDialogContent>
        </QuireDialogRoot>
      </QuireIconProvider>
    </QuireLocaleProvider>
  </QuireThemeProvider>
</template>
