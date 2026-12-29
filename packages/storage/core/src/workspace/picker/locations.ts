import { resolveStorageText } from "../../index.js";
import type { ConnectionForm } from "../connect/types.js";
import { storageMessages } from "../messages/index.js";
import type { StoragePickerProps, StorageSelection } from "./types.js";

/**
 * Keep the provider order, availability and wording consistent across both picker hosts.
 * @param props - The host chooses presentation. Names and availability come from configured providers.
 * @param form - Active draft, absent when browsing.
 * @param locale - Current language.
 * @param current - Provider of the folder currently being browsed.
 * @returns A first-step menu or the standard compact connection form.
 */
export function projectStorageLocations(props: StoragePickerProps, form: ConnectionForm | undefined, locale: string, current?: string) {
  const preferred = props.preferredLocations;
  const zh = locale.startsWith("zh");
  const labels = storageMessages(locale);
  const text = !preferred ? labels : { ...labels, ...(zh ? {
    open: "打开文件", save: "保存到", connections: "位置", add: "添加位置", addTitle: "添加位置",
    choosePlace: "请选择位置", edit: "位置设置", removeTitle: "移除这个位置？", connect: props.mode === "save" ? "下一步" : "添加并打开",
  } : {
    open: "Open file", save: "Save to", connections: "Locations", add: "Add location", addTitle: "Add location",
    choosePlace: "Choose a location", edit: "Location settings", removeTitle: "Remove this location?", connect: props.mode === "save" ? "Next" : "Add and open",
  }) };
  const active = form?.plugin.value;
  const notice = current && props.quickLocations?.[current];
  const options = preferred && form && !active ? props.workspace.plugins.map(item => {
    const disabled = item.isAvailable?.() === false;
    const suffix = zh ? "（暂不支持）" : " (unavailable)";
    const detail = props.locationDetails?.[item.id];
    const label = resolveStorageText(item.name, locale);
    return { id: item.id, name: label + (disabled ? suffix : ""), label, disabled, logo: detail?.logo };
  }) : [];
  const primary = preferred?.flatMap(id => options.filter(item => item.id === id)) ?? [];
  const extra = options.filter(item => !preferred?.includes(item.id));
  const prompt = zh ? "选择位置" : "Choose a location";
  const titles = { cloud: zh ? "网盘" : "Cloud drives", device: zh ? "这台设备" : "This device", other: prompt };
  // Preserve the first appearance of each section and the host's order inside it.
  const sections = new Map<keyof typeof titles, typeof options>();
  for (const item of primary) {
    const key = props.locationDetails?.[item.id]?.group ?? "other";
    const items = sections.get(key);
    if (items) items.push(item);
    else sections.set(key, [item]);
  }
  const groups = Array.from(sections, ([key, items]) => ({ key, title: titles[key], items }));
  const choosing = !!preferred && !!form && !form.record && !active;
  const title = form?.record ? text.edit : preferred && active ? resolveStorageText(active.name, locale)
    : form && (!preferred || props.workspace.records.value.length) ? text.addTitle : text[props.mode];
  const submit = preferred && form?.record ? (zh ? "保存设置" : "Save settings") : text.connect;
  const back = !!preferred && !!active && !form?.record || props.workspace.records.value.length > 0;
  const titleLogo = preferred && active && !form?.record ? props.locationDetails?.[active.id]?.logo : undefined;
  // The file area and its submit action only make sense after a place has been chosen.
  const saved = !!preferred && !form && !current && props.workspace.records.value.length > 0;
  const compact = choosing || saved;
  const footer = !compact || (choosing && back);
  /** @param target - Selection with a conflicting file. @returns Name or full location for the replacement prompt. */
  function replaceHint(target: StorageSelection): string {
    const name = preferred ? target.record.label + " / " + target.path : target.entry?.name ?? target.path;
    return text.replaceHint(name);
  }
  return {
    primary, groups, extra, choosing, saved, compact, footer, text, title, titleLogo, submit, back, replaceHint,
    notice: notice ? resolveStorageText(notice, locale) : "",
    prompt, unavailable: zh ? "暂不支持" : "Unavailable",
    more: zh ? "更多方式" : "More options",
  };
}
