import { resolveStorageText, type StorageConnectionRecord } from "../../index.js";
import { storageMessages } from "../messages/index.js";
import type { StorageWorkspace } from "../connections/types.js";
import type { StoragePickerProps } from "./types.js";

/**
 * @param workspace - Saved drives and installed providers.
 * @param locale - Current interface language.
 * @param details - Optional marks supplied by the host for each provider.
 * @returns Display order, descriptions and the default folder indicator.
 */
export function projectStoragePlaces(workspace: StorageWorkspace, locale: string, details?: StoragePickerProps["locationDetails"]) {
  /** @param record - Saved connection. @returns Position of its kind in the host's list. */
  const rank = (record: StorageConnectionRecord): number => workspace.plugins.findIndex(item => item.id === record.plugin);
  const places = new Map([...workspace.records.value].sort((a, b) => rank(a) - rank(b)).map(record => {
    const plugin = workspace.plugins.find(item => item.id === record.plugin);
    const name = plugin === undefined ? "" : resolveStorageText(plugin.name, locale);
    const about = plugin?.description === undefined ? "" : resolveStorageText(plugin.description, locale);
    const logo = details?.[record.plugin]?.logo;
    return [record.id, { label: record.label, about, ...(logo && {logo}), kind: name === record.label ? "" : name, isDefault: workspace.defaultPlace.value?.connection === record.id }];
  }));
  const records = [...places].map(([value, { label, about, kind, isDefault: marked }]) => {
    // Screen readers get the kind, the default mark and the hint as the description of the option.
    const description = [kind, marked ? storageMessages(locale).isDefault : "", about].filter(Boolean).join(" · ");
    return { value, label, ...(description === "" ? {} : { description }) };
  });
  return {places,records};
}
