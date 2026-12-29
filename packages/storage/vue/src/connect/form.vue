<script setup lang="ts">
import { computed } from "vue";
import { resolveStorageText } from "@quirekit/storage";
import type { StorageField, StoragePlugin, StorageText } from "@quirekit/storage";
import { QuireButton, QuireField, QuireIcon, QuireInput, QuireSelect, QuireSwitch } from "@quirekit/ui/vue";
import { storageMessages } from "@quirekit/storage/workspace";
import type { StorageConnectNotice } from "@quirekit/storage/workspace";
import type { ConnectionForm } from "@quirekit/storage/workspace";

/** Inputs of the connection form. */
interface Props {
  /** State shared with the surrounding dialog, which submits it. */
  readonly form: ConnectionForm;
  /** The user selected the provider in a separate step. */
  readonly fixedKind?: boolean;
  /** Storages offered to the user. */
  readonly plugins: readonly StoragePlugin[];
  /** Interface locale. */
  readonly locale: string;
  /** Host's statement about where secrets are kept. */
  readonly secretsNotice?: StorageText | undefined;
  /** Host's notices about connecting, by plugin identifier. */
  readonly connectNotices?: Readonly<Record<string, StorageConnectNotice>> | undefined;
  /** Whether the settings are being tested. */
  readonly busy: boolean;
}

/** Folder picker offered by Chromium browsers. */
interface FolderPicker {
  /**
   * @param options - Requested access.
   * @returns Chosen folder; rejects when the user cancels.
   */
  showDirectoryPicker(options: { readonly mode: "readwrite" }): Promise<FileSystemDirectoryHandle>;
}

const props = defineProps<Props>();
const text = computed(() => storageMessages(props.locale));
const kinds = computed(() => props.plugins.map(plugin => {
  const disabled = plugin.isAvailable?.() === false;
  const name = localized(plugin.name) ?? plugin.id;
  return { value: plugin.id, label: disabled ? `${name} · ${text.value.unavailable}` : name, disabled };
}));
const notice = computed(() => props.connectNotices?.[props.form.plugin.value?.id ?? ""]);
const hasSecrets = computed(() => props.form.fields.value.some(field => field.type === "secret"));

/**
 * @param value - Text supplied by a plugin or the host.
 * @returns Text in the interface language.
 */
function localized(value: StorageText | undefined): string | undefined {
  return value === undefined ? undefined : resolveStorageText(value, props.locale);
}

/**
 * @param field - Field being shown.
 * @returns Its explanation, plus how an unchanged secret behaves.
 */
function description(field: StorageField): string {
  const kept = field.type === "secret" && props.form.keepsSecrets ? text.value.secretKept : undefined;
  return [localized(field.help), kept].filter(Boolean).join(props.locale.startsWith("zh") ? "" : " ");
}

/**
 * Opens the platform's folder picker. Cancelling leaves the previous choice.
 *
 * @param field - Directory field to fill.
 */
async function chooseFolder(field: StorageField): Promise<void> {
  try {
    props.form.values.value[field.name] = await (window as unknown as FolderPicker).showDirectoryPicker({ mode: "readwrite" });
  } catch (error) {
    if (!(error instanceof Error) || error.name !== "AbortError") throw error;
  }
}
</script>

<template>
  <div class="storage-form qk-layout-panel">
    <p v-if="fixedKind && form.plugin.value?.description" class="storage-text">{{ localized(form.plugin.value.description) }}</p>
    <QuireField v-if="!fixedKind" :label="text.kind" :description="localized(form.plugin.value?.description) ?? ''">
      <template #default="{ controlProps }">
        <QuireSelect v-bind="controlProps" :model-value="form.plugin.value?.id ?? ''" :items="kinds" :label="text.kind" :placeholder="text.choosePlace"
          :disabled="busy || form.record !== undefined" @update:model-value="$event && form.choose($event)" />
      </template>
    </QuireField>
    <template v-for="field in form.fields.value" :key="`${form.plugin.value?.id}:${field.name}`">
      <QuireSwitch v-if="field.type === 'boolean'" :checked="form.values.value[field.name] === true" :label="localized(field.label)!"
        :description="description(field)" :disabled="busy" @update:checked="form.values.value[field.name] = $event" />
      <QuireField v-else :label="localized(field.label)!" :description="description(field)"
        :required="field.required === true && !(field.type === 'secret' && form.keepsSecrets)" :disabled="busy">
        <template v-if="field.link" #meta>
          <a class="storage-link" :href="field.link.url" target="_blank" rel="noopener noreferrer">{{ localized(field.link.label) }}</a>
        </template>
        <template #default="{ controlProps }">
          <QuireSelect v-if="field.type === 'select'" v-bind="controlProps" :label="localized(field.label)!"
            :model-value="String(form.values.value[field.name] ?? '')"
            :items="(field.options ?? []).map(option => ({ value: option.value, label: localized(option.label)! }))"
            @update:model-value="form.values.value[field.name] = $event" />
          <QuireButton v-else-if="field.type === 'directory'" :id="controlProps.id" variant="outline" block :disabled="busy" @click="chooseFolder(field)">
            <template #leading><QuireIcon name="folder" /></template>
            {{ (form.values.value[field.name] as FileSystemDirectoryHandle | undefined)?.name ?? text.chooseFolder }}
          </QuireButton>
          <QuireInput v-else-if="field.type === 'secret'" v-bind="controlProps" type="password" :autocomplete="field.autocomplete ?? 'off'"
            :model-value="form.secrets.value[field.name] ?? ''" @update:model-value="form.secrets.value[field.name] = $event" />
          <QuireInput v-else v-bind="controlProps" :type="field.type === 'url' ? 'url' : 'text'" :autocomplete="field.autocomplete ?? 'off'" spellcheck="false"
            :placeholder="field.placeholder ?? ''" :model-value="String(form.values.value[field.name] ?? '')"
            @update:model-value="form.values.value[field.name] = $event" />
        </template>
      </QuireField>
    </template>
    <QuireField v-if="form.plugin.value" :label="text.label" :disabled="busy">
      <template #default="{ controlProps }">
        <QuireInput v-bind="controlProps" v-model="form.label.value" :placeholder="form.suggestion.value" autocomplete="off" />
      </template>
    </QuireField>
    <p v-if="hasSecrets && secretsNotice" class="qk-layout-note">{{ localized(secretsNotice) }}</p>
    <p v-if="notice" class="qk-layout-note">
      {{ localized(notice.text) }}
      <a v-if="notice.link" class="storage-link" :href="notice.link.url" target="_blank" rel="noopener">{{ localized(notice.link.label) }}</a>
    </p>
  </div>
</template>
