import type { Editor } from "@quirekit/core";
import { normalizeLinkHref } from "@quirekit/extension-link";
import type { QuireKitToolbarEntry, QuireKitToolbarRow } from "@quirekit/ui";
import { localizeBlockEntries, translateBlockText } from "../localization/text";
import { describeBlockLink, followBlockLink } from "../sections/links";
import { inlineWebMetadata } from "../web-card/metadata";
import { webLinkViewMenu, requestedWebLinkView } from "../web-card/menu";
import type { BlockLinkTarget } from "./types";

/** @param href - Mail link. @returns Readable recipients without scheme and message fields. */
function mailRecipients(href: string): string {
  const address = href.slice("mailto:".length).split("?", 1)[0]!;
  try { return decodeURIComponent(address) || href; } catch { return address; }
}

/**
 * @param editor - Document with optional internal anchors.
 * @param target - Captured inline source.
 * @param locale - Interface locale, never applied to authored labels.
 * @returns Primary action and its readable destination.
 */
function describe(editor: Editor, target: BlockLinkTarget, locale: string) {
  const href = target.range?.href ?? "", block = href ? describeBlockLink(editor, href) : null;
  if (block) return { action: "跳转到文档内位置", icon: "cornerDownRight", text: block.text || translateBlockText(locale, "文档内位置"), address: undefined, missing: !block.present };
  if (/^mailto:/iu.test(href)) return { action: "写邮件", icon: "mail", text: mailRecipients(href), address: undefined, missing: false };
  return { action: "打开链接", icon: "externalLink", text: href || translateBlockText(locale, "打开链接"), address: href || undefined, missing: false };
}

/**
 * @param editor - Active document and registered commands.
 * @param target - Complete link snapshot.
 * @param locale - Interface language.
 * @param copying - The captured address is being copied.
 * @param surface - Local task host for nested menu focus.
 * @returns Toolbar entries with stable commands and an untranslated authored address.
 */
export function blockLinkTools(editor: Editor, target: BlockLinkTarget, locale: string,
  copying: boolean, surface?: HTMLElement | null): QuireKitToolbarEntry[] {
  const destination = describe(editor, target, locale);
  const unavailable = destination.missing ? { disabled: true, disabledReason: "目标已不存在" } : {};
  const actions: QuireKitToolbarEntry[] = [
    { value: "address-separator", label: "", kind: "separator" },
    ...(target.range && inlineWebMetadata(target) && editor.state.schema.nodes.webCard ? [webLinkViewMenu(
      target.text === target.range.href ? "link" : "title",
      view => target.editable && editor.can().setBlockLinkView(target, view), surface ?? undefined
    )] : []),
    { value: "open", label: destination.action, icon: destination.icon, ...unavailable },
    { value: "edit", label: "编辑链接", icon: "edit", disabled: !target.editable },
    { value: "copy", label: "复制链接", icon: "copy", disabled: copying },
    { value: "remove", label: "取消链接", icon: "linkOff", disabled: !target.editable }
  ];
  return [
    { value: "address", label: destination.text, tooltip: destination.address ?? translateBlockText(locale, destination.action),
      ...localizeBlockEntries(locale, unavailable), attributes: { "data-block-link-address": "" } },
    ...localizeBlockEntries(locale, actions)
  ];
}

/**
 * @param editor - Document with optional web cards and internal anchors.
 * @param target - Captured link.
 * @param owner - Window owner for external navigation.
 * @param action - Localized toolbar entry's stable value.
 * @returns Follow-up intent owned by the host framework.
 */
export function runBlockLinkTool(editor: Editor, target: BlockLinkTarget, owner: Document, action: string) {
  const view = requestedWebLinkView(action);
  if (view) {
    if (!target.editable || !editor.commands.setBlockLinkView(target, view)) return;
    return view === "link" || view === "title" ? "refresh" : "focus";
  }
  if (action === "open" || action === "address") {
    const href = normalizeLinkHref(target.range?.href);
    if (!href) return;
    if (followBlockLink(editor, href)) return "dismiss";
    try { owner.defaultView?.open(href, "_blank", "noopener,noreferrer"); }
    catch { return "error"; }
  } else if (action === "copy" || (target.editable && (action === "edit" || action === "remove"))) return action;
}


/**
 * @param items - Localized entries from the active occurrence.
 * @param locale - Interface language.
 * @returns Destination and direct actions in separate phone rows without a nested overflow menu.
 */
export function blockLinkRows(items: readonly QuireKitToolbarEntry[], locale: string): QuireKitToolbarRow[] {
  const presentation = items.filter(item => item.value === "view");
  return [
    {value:"destination", label:translateBlockText(locale,"链接地址"), items:items.filter(item => item.value === "address")},
    ...presentation.length ? [{value:"presentation", label:translateBlockText(locale,"链接展示方式"), items:presentation}] : [],
    {value:"actions", label:translateBlockText(locale,"链接快捷操作"), items:items.filter(item =>
      item.value !== "address" && item.value !== "view" && item.kind !== "separator")}
  ];
}
