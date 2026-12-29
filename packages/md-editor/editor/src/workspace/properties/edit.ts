import { propertyDraft, propertyFormValue, type DocumentPropertiesProps, type DocumentProperty } from "@quirekit/msfe-markdown-extras";
import type { MdPropertyDraft } from "./types";

/** @param view - Capture the current header revision once. @param entry - Existing field, omitted for a new row. @returns An uncommitted local draft. */
export function mdPropertyDraft(view: DocumentPropertiesProps, entry?: DocumentProperty): MdPropertyDraft {
  return { view, entry, key: entry?.key ?? "", text: entry ? propertyDraft(entry) : "" };
}

/** @param draft - Inputs tied to the original revision, even if the active document has since changed. @returns A localized rejection, or an empty string on success. */
export function saveMdProperty({ view, entry, key, text }: MdPropertyDraft): string {
  const en = view.locale === "en";
  if (!entry) {
    if (view.change({ type: "add", key, value: text }).ok) return "";
    return en ? "Use a unique name. Reopen the form if the document changed." : "请使用唯一的属性名，文档变化后请重新打开表单。";
  }
  if (text === propertyDraft(entry)) return "";
  const value = propertyFormValue(entry, text);
  if (value === undefined) return en ? "Enter a valid value." : "请输入有效的值。";
  if (view.change({ type: "set", key: entry.key, value }).ok) return "";
  return en ? "The document changed. Reopen this field to edit its current value." : "文档已变化，请重新打开此字段编辑当前值。";
}

/**
 * @param view - Live accepted projection.
 * @param entry - Row being removed.
 * @param element - Mounted row used only to recover keyboard focus.
 * @returns Rejection text or a callback after the native view has committed the new projection.
 */
export function removeMdProperty(view: DocumentPropertiesProps, entry: DocumentProperty, element: HTMLElement): string | (() => void) {
  const panel = element.closest(".md-properties");
  const rows = [...panel?.querySelectorAll("[data-property-key]") ?? []];
  const index = rows.indexOf(element);
  if (!view.change({ type: "remove", key: entry.key }).ok) return view.locale === "en" ? "Unable to remove this property." : "未能删除此属性。";
  return () => {
    if (!panel?.isConnected) return;
    const active = panel.ownerDocument.activeElement;
    if (active && !element.contains(active) && active !== panel.ownerDocument.body) return;
    const actions = [...panel.querySelectorAll<HTMLButtonElement>("[data-property-edit]")].filter(button => button.getClientRects().length);
    (actions[Math.min(index, actions.length - 1)] ?? panel.querySelector<HTMLButtonElement>("[data-property-add-trigger]"))?.focus();
  };
}
