<script setup lang="ts">
import { defaultTheme, quireIconRegistry } from "@quirekit/ui";
import { QuireDialogContent, QuireDialogRoot, QuireIcon, QuireIconProvider, QuireThemeProvider } from "@quirekit/ui/vue";
import { computed, ref } from "vue";
import type { fetchQuireAiProviderModels } from "../catalog";
import { quireAiBuiltinProviders } from "../providers";
import type { QuireAiProviderPlugin, QuireAiProviderSettingsDraft } from "../types";
import ModelsPage from "./models-page.vue";

const props = defineProps<{
  /** Dialog visibility owned by the controller. */
  readonly state: { readonly open: boolean };
  /** Settings loaded when the page started. */
  readonly initialDraft: QuireAiProviderSettingsDraft;
  /** Host-kept settings: a team's models or one person's own. */
  readonly managed?: "team" | "personal" | undefined;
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

/** Wording of host-kept settings. */
const MANAGED = {
  team: { title: "团队 AI 模型", description: "由管理员统一配置，成员无需设置。密钥保存在服务端。" },
  personal: { title: "个人 AI 模型", description: "为本机配置模型，密钥保存在系统钥匙串。" }
} as const;
const sections = [{ id: "models", label: "模型", icon: "bot" }] as const;
const section = ref<(typeof sections)[number]["id"]>("models");
const current = ref(props.initialDraft);
const managedText = computed(() => props.managed ? MANAGED[props.managed] : undefined);

/** @param draft - Settings to store; the page shows them once stored. */
async function save(draft: QuireAiProviderSettingsDraft): Promise<void> {
  current.value = await props.save(draft);
}
</script>

<template>
  <QuireThemeProvider :theme="defaultTheme">
    <QuireIconProvider :registry="quireIconRegistry">
      <QuireDialogRoot :open="state.open" @update:open="!$event && emit('close')">
        <QuireDialogContent :title="managedText?.title ?? '设置'" size="large" class="qk-ai-settings" data-ai-provider-settings-dialog="true">
          <div class="qk-ai-settings__layout">
            <nav class="qk-ai-settings__nav" aria-label="设置分类">
              <button v-for="item in sections" :key="item.id" type="button" class="qk-ai-settings__nav-item"
                :aria-current="section === item.id ? 'page' : undefined" @click="section = item.id">
                <QuireIcon :name="item.icon" :size="16" />{{ item.label }}
              </button>
            </nav>
            <ModelsPage v-if="section === 'models'" :draft="current" :plugins="providers ?? quireAiBuiltinProviders" :managed="managed !== undefined"
              :description="managedText?.description" :owner-document="ownerDocument" :save="save" :fetch-models="fetchModels" />
          </div>
        </QuireDialogContent>
      </QuireDialogRoot>
    </QuireIconProvider>
  </QuireThemeProvider>
</template>

<style scoped>
.qk-ai-settings__layout { display: grid; grid-template-columns: 168px minmax(0, 1fr); gap: 28px; }
.qk-ai-settings__nav { display: flex; flex-direction: column; gap: 2px; align-self: start; position: sticky; top: 0; }
.qk-ai-settings__nav-item { display: flex; align-items: center; gap: 10px; height: 36px; padding: 0 10px; border: 0; border-radius: var(--qk-radius-control);
  background: none; color: var(--qk-color-text-secondary); font: inherit; font-size: var(--qk-type-compact-font-size); text-align: start; cursor: pointer; }
.qk-ai-settings__nav-item:hover { background: var(--qk-color-surface-hover); }
.qk-ai-settings__nav-item[aria-current="page"] { background: var(--qk-color-surface-selected); color: var(--qk-color-text-primary); font-weight: 500; }
@media (max-width: 640px) {
  .qk-ai-settings__layout { grid-template-columns: 1fr; gap: 12px; }
  .qk-ai-settings__nav { position: static; flex-direction: row; }
}
</style>
