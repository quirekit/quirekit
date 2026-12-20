<script setup lang="ts">
import { useQuireKitLocale, QuireButton, QuireField, QuireFieldset, QuireIcon, QuireSegmented, QuireSelect } from "@quirekit/ui/vue";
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
import { useProviderText } from "./messages";
import "./styles.css";

const t = useProviderText();
const locale = useQuireKitLocale();

/** @param entry - Saved connection. @returns Localized default name, preserving user-entered labels. */
function displayLabel(entry: QuireAiProviderEntry): string {
  const plugin = entry.plugin;
  return locale.value.startsWith("en") && plugin?.englishLabel && entry.label === plugin.providerLabel
    ? plugin.englishLabel : entry.label;
}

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

/** Row whose form is open: a provider key, the Host row or the new provider form. */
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
const kinds = computed(() => [{ value: "provider", label: t("provider") }, { value: "custom", label: t("custom") },
  ...(props.managed ? [] : [{ value: "host", label: t("host") }])]);
const addInitial = computed(() => kind.value === "custom" || plugin.value === undefined ? customEdit() : editOfPlugin(plugin.value));
const hostState = ref<"checking" | "ok" | "error">("checking");
const hint = computed(() => props.description ?? (!viaHost.value ? t("directHint")
  : hostState.value === "error" ? t("offlineHint") : t("hostHint")));
const hostStatus = computed(() => hostState.value === "ok" ? { tone: "ok" as const, text: props.draft.hostUrl }
  : hostState.value === "error" ? { tone: "error" as const, text: `${props.draft.hostUrl} · ${t("offline")}` }
    : { tone: "idle" as const, text: `${props.draft.hostUrl} · ${t("checking")}` });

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
  catch (cause) { error.value = cause instanceof Error && cause.message ? cause.message : t("saveFailed"); return false; }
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
  if (viaHost.value) return { tone: "idle", text: t("unused") };
  const check = checks.get(entry.key);
  if (check?.status === "error") return { tone: "error", text: t("failed") };
  if (check?.status === "connected") return { tone: "ok", text: t("connected") };
  return entry.profiles[0]!.apiKey.trim() === "" ? { tone: "idle", text: t("noKey") } : { tone: "ok" };
}

/** @param entry - Provider. @returns What removing it takes away. */
const removal = (entry: QuireAiProviderEntry) => t("removal", entry.profiles.length);
</script>

<template>
  <section class="qk-ai-models-page">
    <p class="qk-ai-models-page__hint">{{ hint }}</p>
    <ul class="qk-ai-models-page__rows">
      <ProviderRow v-if="viaHost" :label="t('host')" :status="hostStatus" :open="opened === 'host'"
        :remove-description="t('removeHost')" :remove="async () => { if (!await commit(disconnectQuireAiHost(draft))) throw new Error(error); }" @edit="open('host')">
        <HostForm :initial="draft.hostUrl" :busy="busy" :error="error" @cancel="open(undefined)" @submit="commit(connectQuireAiHost(draft, $event))" />
      </ProviderRow>
      <ProviderRow v-for="entry in entries" :key="entry.key" :logo="entry.plugin?.logo" :label="displayLabel(entry)" :status="statusOf(entry)"
        :open="opened === entry.key" :remove-description="removal(entry)" :remove="() => remove(entry)" @edit="open(entry.key)">
        <ProviderForm :initial="editOfEntry(entry)" :plugin="entry.plugin" :custom="entry.plugin === undefined" :managed="managed" :owner-document="ownerDocument"
          :busy="busy" :error="error" :fetch-models="fetchModels" @cancel="open(undefined)" @submit="(edit, check) => submit(entry, entry.plugin, edit, check)" />
      </ProviderRow>
    </ul>

    <QuireButton v-if="opened !== 'add'" block size="md" variant="outline" data-ai-provider-add @click="open('add')">
      <template #leading><QuireIcon name="plus" /></template>
      {{ t('addProvider') }}
    </QuireButton>
    <QuireFieldset v-else :legend="t('addProvider')" legend-hidden>
      <QuireSegmented v-model="kind" :items="kinds" :label="t('connection')" size="sm" />
      <template v-if="kind === 'provider'">
        <QuireField v-slot="{ controlProps }" :label="t('provider')" width="100%">
          <QuireSelect v-bind="controlProps" v-model="pluginId" :label="t('provider')" :items="pluginItems" width="100%" data-ai-provider-preset>
            <template #leading><ProviderLogo :logo="plugin?.logo" :label="plugin?.label ?? ''" :size="18" /></template>
            <template #item="{ item }">
              <span class="qk-ai-models-page__option"><ProviderLogo :logo="plugins.find(entry => entry.id === item.value)?.logo" :label="item.label" :size="16" />{{ item.label }}
                <span v-if="plugins.find(entry => entry.id === item.value)?.signIn && !managed" class="qk-ai-models-page__option-note">{{ t('signInAvailable') }}</span></span>
            </template>
          </QuireSelect>
        </QuireField>
      </template>
      <HostForm v-if="kind === 'host'" :initial="draft.hostUrl" :busy="busy" :error="error" @cancel="open(undefined)" @submit="commit(connectQuireAiHost(draft, $event))" />
      <ProviderForm v-else :initial="addInitial" :plugin="kind === 'provider' ? plugin : undefined" :custom="kind === 'custom'" :managed="managed" :owner-document="ownerDocument"
        :busy="busy" :error="error" :fetch-models="fetchModels" @cancel="open(undefined)" @submit="(edit, check) => submit(undefined, kind === 'provider' ? plugin : undefined, edit, check)" />
    </QuireFieldset>
  </section>
</template>
