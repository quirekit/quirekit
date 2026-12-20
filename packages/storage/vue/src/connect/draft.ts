import { computed, ref } from "vue";
import type { ComputedRef, Ref } from "vue";
import { resolveStorageText } from "@quirekit/storage";
import type { StorageConnectionRecord, StorageField, StoragePlugin } from "@quirekit/storage";
import type { StorageConnectionDraft } from "../workspace/index.js";

/** Editable state of the connection form. */
export interface ConnectionForm {
  /** Connection being changed, or undefined for a new one. */
  readonly record: StorageConnectionRecord | undefined;
  /** Whether empty secrets keep their stored value. */
  readonly keepsSecrets: boolean;
  /** Selected storage kind. */
  readonly plugin: ComputedRef<StoragePlugin | undefined>;
  /** Connection name; empty uses a suggestion. */
  readonly label: Ref<string>;
  /** Name used while {@link ConnectionForm.label} is empty. */
  readonly suggestion: ComputedRef<string>;
  /** Entered settings of every field that is not a secret. */
  readonly values: Ref<Record<string, unknown>>;
  /** Newly entered secrets. */
  readonly secrets: Ref<Record<string, string>>;
  /** Fields that apply to the current settings. */
  readonly fields: ComputedRef<readonly StorageField[]>;
  /** Whether every required field has a value. */
  readonly complete: ComputedRef<boolean>;
  /** @param id - Storage kind to switch to; entered settings of the previous kind are dropped. */
  choose(id: string): void;
  /** @returns Settings to test and store. */
  draft(): StorageConnectionDraft;
}

/**
 * @param plugin - Storage kind.
 * @returns Initial settings of a new connection.
 */
function defaults(plugin: StoragePlugin | undefined): Record<string, unknown> {
  return Object.fromEntries((plugin?.fields ?? [])
    .filter(field => field.type !== "secret" && field.defaultValue !== undefined)
    .map(field => [field.name, field.defaultValue]));
}

/**
 * Creates the state behind the connection form.
 *
 * @param plugins - Storages offered to the user.
 * @param record - Connection to change, or undefined for a new one.
 * @param locale - Current locale, used for the suggested name.
 * @param keepsSecrets - Whether the connection still has working secrets that may stay as they are.
 * @returns Form state.
 */
export function createConnectionForm(plugins: readonly StoragePlugin[], record: StorageConnectionRecord | undefined, locale: string, keepsSecrets = false): ConnectionForm {
  const id = ref(record?.plugin ?? plugins.find(plugin => plugin.isAvailable?.() !== false)?.id ?? "");
  const plugin = computed(() => plugins.find(item => item.id === id.value));
  const label = ref(record?.label ?? "");
  const values = ref<Record<string, unknown>>({ ...defaults(plugin.value), ...record?.values });
  const secrets = ref<Record<string, string>>({});
  const fields = computed(() => (plugin.value?.fields ?? []).filter(({ visibleWhen }) =>
    visibleWhen === undefined || values.value[visibleWhen.field] === visibleWhen.equals));
  const suggestion = computed(() => {
    const directory = fields.value.find(field => field.type === "directory");
    const handle = directory && values.value[directory.name] as { readonly name?: string } | undefined;
    return handle?.name ?? (plugin.value ? resolveStorageText(plugin.value.name, locale) : "");
  });
  const complete = computed(() => fields.value.every(field => field.required !== true
    || (field.type === "secret" ? keepsSecrets || Boolean(secrets.value[field.name]) : values.value[field.name] !== undefined && values.value[field.name] !== "")));

  return {
    record, keepsSecrets, plugin, label, suggestion, values, secrets, fields, complete,
    choose: next => {
      id.value = next;
      values.value = defaults(plugin.value);
      secrets.value = {};
    },
    draft: () => {
      const visible = new Set(fields.value.map(field => field.name));
      const keep = <T>(entries: Record<string, T>): Record<string, T> =>
        Object.fromEntries(Object.entries(entries).filter(([name, value]) => visible.has(name) && value !== "" && value !== undefined));
      return {
        ...(record === undefined ? {} : { id: record.id }),
        plugin: id.value,
        label: label.value.trim() || suggestion.value,
        // Addresses and account names are often pasted with surrounding blanks.
        values: keep(Object.fromEntries(Object.entries(values.value).map(([name, value]) => [name, typeof value === "string" ? value.trim() : value]))),
        secrets: keep(secrets.value)
      };
    }
  };
}
