<script setup lang="ts">
import { QuireField, QuireIcon, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
import { loadQuireAiPiHostCatalog } from "@quirekit/ai-orchestrator-pi";
import { computed, reactive, ref, watch } from "vue";
import { quireAiProviderKey, type fetchQuireAiProviderModels } from "../catalog";
import type { QuireAiProviderPlugin, QuireAiProviderSettingsDraft } from "../types";
import { applyProviderEdit, connectQuireAiHost, customEdit, disconnectQuireAiHost, editOfEntry, editOfPlugin, quireAiProviderEntries, removeProviderEntry } from "./entries";
import HostForm from "./host-form.vue";
import ProviderForm from "./provider-form.vue";
import ProviderLogo from "./provider-logo.vue";
import ProviderRow from "./provider-row.vue";
import type { QuireAiProviderCheck, QuireAiProviderEdit, QuireAiProviderEntry } from "./types";

const props = defineProps<{
  /** Saved settings. */
  readonly draft: QuireAiProviderSettingsDraft;
  /** Provider plugins offered for adding. */
  readonly plugins: readonly QuireAiProviderPlugin[];
  /** Host-kept settings: masks instead of keys, no account flows. */
  readonly managed: boolean;
  /** Sentence under the page title. */
  readonly description?: string | undefined;
  /** Document that owns the dialog. */
  readonly ownerDocument?: Document | undefined;
  /** Saves complete settings; rejects with a sentence to show. */
  readonly save: (draft: QuireAiProviderSettingsDraft) => Promise<void>;
  /** Fetch implementation for model lists. */
  readonly fetchModels?: typeof fetchQuireAiProviderModels | undefined;
  /** Checks that a Host answers; rejects when it cannot be reached. Defaults to loading its model list. */
  readonly checkHost?: ((hostUrl: string) => Promise<unknown>) | undefined;
}>();

/** Row whose form is open: a provider key, the Host row or the add card. */
const opened = ref<string>();
const kind = ref<"provider" | "custom" | "host">("provider");
const pluginId = ref(props.plugins[0]?.id ?? "");
const busy = ref(false);
const error = ref("");
const checks = reactive(new Map<string, QuireAiProviderCheck>());

const entries = computed(() => quireAiProviderEntries(props.draft.profiles, props.plugins));
const viaHost = computed(() => props.draft.mode === "host");
const plugin = computed(() => props.plugins.find(item => item.id === pluginId.value));
const pluginItems = computed(() => props.plugins.map(item => ({ value: item.id, label: item.label })));
const kinds = computed(() => [{ value: "provider", label: "服务商" }, { value: "custom", label: "自定义接口" },
  ...(props.managed ? [] : [{ value: "host", label: "Host 服务" }])]);
const addInitial = computed(() => kind.value === "custom" || plugin.value === undefined ? customEdit() : editOfPlugin(plugin.value));
const hostState = ref<"checking" | "ok" | "error">("checking");
const hint = computed(() => props.description ?? (!viaHost.value ? "登录账号或填入 API 密钥，即可使用对应服务商的模型。"
  : hostState.value === "error" ? "Host 服务无法连接。请启动 Host，或在下面的服务商中填入密钥直接连接。" : "当前通过 Host 服务连接，下面的服务商暂不使用。"));
const hostStatus = computed(() => hostState.value === "ok" ? { tone: "ok" as const, text: props.draft.hostUrl }
  : hostState.value === "error" ? { tone: "error" as const, text: `${props.draft.hostUrl} · 无法连接` }
    : { tone: "idle" as const, text: `${props.draft.hostUrl} · 检查中` });

// The Host row shows whether the Host answers now, not merely that one is configured.
watch(() => viaHost.value ? props.draft.hostUrl : undefined, async (hostUrl) => {
  if (hostUrl === undefined) return;
  hostState.value = "checking";
  const check = props.checkHost ?? ((url: string) => loadQuireAiPiHostCatalog({ hostUrl: url }));
  const answered = await check(hostUrl).then(() => true, () => false);
  if (props.draft.hostUrl === hostUrl) hostState.value = answered ? "ok" : "error";
}, { immediate: true });

/** @param target - Row to open, or undefined to close the open form. */
function open(target: string | undefined): void { opened.value = target; error.value = ""; }

/** @param next - Settings to save. @returns Whether saving succeeded; the open form stays on failure. */
async function commit(next: QuireAiProviderSettingsDraft): Promise<boolean> {
  busy.value = true; error.value = "";
  try { await props.save(next); opened.value = undefined; return true; }
  catch (cause) { error.value = cause instanceof Error && cause.message ? cause.message : "保存失败，请重试。"; return false; }
  finally { busy.value = false; }
}

/**
 * @param entry - Provider edited; undefined when adding.
 * @param source - Plugin it comes from.
 * @param edit - The form.
 * @param check - Model list request made in the form.
 */
async function submit(entry: QuireAiProviderEntry | undefined, source: QuireAiProviderPlugin | undefined, edit: QuireAiProviderEdit, check: QuireAiProviderCheck | undefined): Promise<void> {
  if (!await commit(applyProviderEdit(props.draft, entry, edit, source)) || check === undefined) return;
  checks.set(quireAiProviderKey({ protocol: edit.protocol, baseUrl: edit.baseUrl.trim(), authScheme: edit.authScheme, apiKey: edit.apiKey.trim() }), check);
}

/** @param entry - Provider to remove; failures surface in the confirmation. */
async function remove(entry: QuireAiProviderEntry): Promise<void> {
  if (!await commit(removeProviderEntry(props.draft, entry))) throw new Error(error.value);
}

/** @param entry - Provider. @returns Its dot and words. */
function statusOf(entry: QuireAiProviderEntry): { tone: "ok" | "error" | "idle"; text?: string } {
  if (viaHost.value) return { tone: "idle", text: "未使用" };
  const check = checks.get(entry.key);
  if (check?.status === "error") return { tone: "error", text: "连接失败" };
  if (check?.status === "connected") return { tone: "ok", text: "已连接" };
  return entry.profiles[0]!.apiKey.trim() === "" ? { tone: "idle", text: "未填密钥" } : { tone: "ok" };
}

/** @param entry - Provider. @returns What removing it takes away. */
const removal = (entry: QuireAiProviderEntry) => `会移除它的 ${entry.profiles.length} 个模型和密钥。`;
</script>

<template>
  <section class="qk-ai-models-page">
    <h2 class="qk-ai-models-page__title">模型</h2>
    <p class="qk-ai-models-page__hint">{{ hint }}</p>
    <ul class="qk-ai-models-page__rows">
      <ProviderRow v-if="viaHost" label="Host 服务" :status="hostStatus" :open="opened === 'host'"
        remove-description="之后改用下面的服务商直接连接。" :remove="async () => { if (!await commit(disconnectQuireAiHost(draft))) throw new Error(error); }" @edit="open('host')">
        <HostForm :initial="draft.hostUrl" :busy="busy" :error="error" @cancel="open(undefined)" @submit="commit(connectQuireAiHost(draft, $event))" />
      </ProviderRow>
      <ProviderRow v-for="entry in entries" :key="entry.key" :logo="entry.plugin?.logo" :label="entry.label" :status="statusOf(entry)"
        :open="opened === entry.key" :remove-description="removal(entry)" :remove="() => remove(entry)" @edit="open(entry.key)">
        <ProviderForm :initial="editOfEntry(entry)" :plugin="entry.plugin" :custom="entry.plugin === undefined" :managed="managed" :owner-document="ownerDocument"
          :busy="busy" :error="error" :fetch-models="fetchModels" @cancel="open(undefined)" @submit="(edit, check) => submit(entry, entry.plugin, edit, check)" />
      </ProviderRow>
    </ul>

    <button v-if="opened !== 'add'" type="button" class="qk-ai-models-page__add" data-ai-provider-add @click="open('add')">
      <QuireIcon name="plus" :size="16" />添加模型提供商
    </button>
    <div v-else class="qk-ai-models-page__add-card">
      <QuireSegmented v-model="kind" :items="kinds" label="接入方式" size="sm" class="qk-ai-models-page__kinds" />
      <template v-if="kind === 'provider'">
        <QuireField v-slot="{ controlProps }" label="服务商" width="280px">
          <QuireSelect v-bind="controlProps" v-model="pluginId" label="服务商" :items="pluginItems" width="280px" data-ai-provider-preset>
            <template #leading><ProviderLogo :logo="plugin?.logo" :label="plugin?.label ?? ''" :size="18" /></template>
            <template #item="{ item }">
              <span class="qk-ai-models-page__option"><ProviderLogo :logo="plugins.find(entry => entry.id === item.value)?.logo" :label="item.label" :size="16" />{{ item.label }}
                <span v-if="plugins.find(entry => entry.id === item.value)?.signIn && !managed" class="qk-ai-models-page__option-note">可登录</span></span>
            </template>
          </QuireSelect>
        </QuireField>
      </template>
      <HostForm v-if="kind === 'host'" :initial="draft.hostUrl" :busy="busy" :error="error" @cancel="open(undefined)" @submit="commit(connectQuireAiHost(draft, $event))" />
      <ProviderForm v-else :initial="addInitial" :plugin="kind === 'provider' ? plugin : undefined" :custom="kind === 'custom'" :managed="managed" :owner-document="ownerDocument"
        :busy="busy" :error="error" :fetch-models="fetchModels" @cancel="open(undefined)" @submit="(edit, check) => submit(undefined, kind === 'provider' ? plugin : undefined, edit, check)" />
    </div>
  </section>
</template>

<style scoped>
.qk-ai-models-page { display: flex; flex-direction: column; gap: 10px; min-width: 0; padding-bottom: 8px; }
.qk-ai-models-page__title { margin: 0; font-size: 15px; font-weight: 600; }
.qk-ai-models-page__hint { margin: -4px 0 8px; color: var(--qk-color-text-tertiary); font-size: var(--qk-type-compact-font-size); }
.qk-ai-models-page__rows { display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; }
.qk-ai-models-page__rows:empty { display: none; }
.qk-ai-models-page__add { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 48px; border: 1px dashed var(--qk-color-border-default);
  border-radius: var(--qk-radius-group); background: var(--qk-color-surface-subtle); color: var(--qk-color-text-secondary); font: inherit;
  font-size: var(--qk-type-compact-font-size); cursor: pointer; }
.qk-ai-models-page__add:hover { background: var(--qk-color-surface-hover); }
.qk-ai-models-page__add-card { display: flex; flex-direction: column; gap: 14px; padding: 18px; border-radius: var(--qk-radius-group); background: var(--qk-color-surface-subtle); }
.qk-ai-models-page__kinds { align-self: flex-start; }
.qk-ai-models-page__option { display: inline-flex; align-items: center; gap: 8px; }
.qk-ai-models-page__option-note { color: var(--qk-color-text-tertiary); font-size: var(--qk-type-helper-font-size); }
</style>
