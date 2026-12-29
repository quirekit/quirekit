import type { MsfeEditor } from "@quirekit/msfe-core";
import type { QuireKitToolbarEntry } from "@quirekit/ui";
import { mobileTableToolbar, mobileActionDirectory } from "../../vue/mobile/catalog";
import { toolbarHistoryItems } from "../../vue/toolbar/configuration";
import { mdEditorMessages } from "../../vue/messages";
import type { MdEditorLocale } from "../../types";

/** @param entries - Canonical toolbar entries. @param locale - Label language. @returns Condensed touch heading choices. */
export function mobileHeadings(entries: readonly QuireKitToolbarEntry[], locale: MdEditorLocale): readonly QuireKitToolbarEntry[] {
  const text = mdEditorMessages[locale];
  const heading = entries.find(entry => entry.value === "heading");
  return ["paragraph", "h1", "h2", "h3", "h4", "h5", "h6"].map((key, index) => ({ value: `heading-${index}`, label: text[key as "h1"], text: index ? `H${index}` : text.paragraph, kind: "toggle", pressed: heading?.payload === `heading-${index}`, disabled: heading?.disabled ?? true }));
}

/** @param editor - Source owner. @param entries - Installed commands. @param locale - Label language. @returns Adaptive bottom row. */
export function mobileDockItems(editor: MsfeEditor, entries: readonly QuireKitToolbarEntry[], locale: MdEditorLocale): readonly QuireKitToolbarEntry[] {
  const text = mdEditorMessages[locale];
  return [
  { value: "files", label: text.importExport, icon: "menu" },
  ...(toolbarHistoryItems(editor, locale).children ?? []),
  { value: "insert", label: text.insert, icon: "insert", disabled: editor.state.readOnly },
  { value: "format", label: text.heading, icon: "type", disabled: editor.state.readOnly },
  { value: "list", label: text.blocks, icon: "listBullet", disabled: editor.state.readOnly },
  ...(entries.some(entry => entry.value === "comments" && !entry.hidden) ? [{ value: "comments", label: text.comments, icon: "messageSquareText" }] : []),
  ...mobileTableToolbar(entries.find(entry => entry.value === "table-actions")),
  ];
}

/** @param entries - Canonical installed tools. @param locale - Label language. @returns The two groups of compact formatting rows. */
export function mobileFormatRows(entries: readonly QuireKitToolbarEntry[], locale: MdEditorLocale) {
  const text = mdEditorMessages[locale];
  const formats = entries.find(entry => entry.value === "format")?.children ?? [];
  const headings = mobileHeadings(entries, locale);
  return [formats, headings].flatMap((items, group) => [items.slice(0, 4), items.slice(4)].map((row, index) => ({
    label:(group ? text.heading : text.format) + " " + (index + 1), items:row,
  })));
}

/** @param entries - Canonical installed tools. @param branch - Current file directory identity. @returns Visible file actions, current group and per-format icons. */
export function mobileFileDirectory(entries: readonly QuireKitToolbarEntry[], branch: string) {
  const rows = entries.find(entry => entry.value === "files")?.items ?? [];
  const icons = new Map(rows.flatMap(row => row.children ?? []).map(row => [row.value, row.fileKind]));
  const root = mobileActionDirectory(rows);
  const group = root.find(row => row.value === branch && row.kind === "branch");
  return { icons, actions:group?.kind === "branch" ? group.children : root, group };
}

/** @param entries - Installed toolbar. @returns The full list row as one floating toolbar. */
export function mobileListItems(entries: readonly QuireKitToolbarEntry[]) {
  return entries.find(entry => entry.value === "blocks")?.children ?? [];
}

/** @param trigger - Current dock trigger. @returns A viewport anchor, retained when the touch keyboard closes. */
export function mobileListPoint(trigger: HTMLElement | null) {
  const rect = trigger?.getBoundingClientRect();
  return { left:(rect?.left ?? 0) + "px", top:(rect?.top ?? 0) + "px" };
}

/** @param value - Mobile command. @returns Whether the dock owns a follow-up surface. */
export function isMdDockPanel(value: string) {
  return ["insert","image","format","list","files"].includes(value);
}
