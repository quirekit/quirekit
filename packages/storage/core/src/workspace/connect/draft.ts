import { resolveStorageText } from "../../index.js";
import type { StorageConnectionRecord, StoragePlugin } from "../../index.js";
import type { StorageBindings } from "../state/types.js";
import type { ConnectionForm } from "./types.js";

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
 * @param state - Picker state owner.
 * @param plugins - Storages offered to the user.
 * @param record - Connection to change, or undefined for a new one.
 * @param locale - Current locale, used for the suggested name.
 * @param keepsSecrets - Whether the connection still has working secrets that may stay as they are.
 * @returns Form state.
 */
export function createConnectionForm(state: StorageBindings, plugins: readonly StoragePlugin[], record: StorageConnectionRecord | undefined, locale: string, keepsSecrets = false): ConnectionForm {
  // The kind is the user's choice, unless there is only one.
  const usable = plugins.filter(plugin => plugin.isAvailable?.() !== false);
  const id = state.field(record?.plugin ?? (usable.length === 1 ? usable[0]!.id : ""));
  const plugin = state.derive(() => plugins.find(item => item.id === id.value));
  const label = state.field(record?.label ?? "");
  const values = state.form<Record<string, unknown>>({ ...defaults(plugin.value), ...record?.values });
  const secrets = state.form<Record<string, string>>({});
  const fields = state.derive(() => (plugin.value?.fields ?? []).filter(({ visibleWhen }) =>
    visibleWhen === undefined || values.value[visibleWhen.field] === visibleWhen.equals));
  const suggestion = state.derive(() => {
    const directory = fields.value.find(field => field.type === "directory");
    const handle = directory && values.value[directory.name] as { readonly name?: string } | undefined;
    return handle?.name ?? (plugin.value ? resolveStorageText(plugin.value.name, locale) : "");
  });
  const complete = state.derive(() => plugin.value !== undefined && fields.value.every(field => field.required !== true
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
