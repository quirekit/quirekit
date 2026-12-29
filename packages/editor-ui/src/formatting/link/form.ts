import type { EditorLinkTargetMode } from "./types";

/**
 * Projects the targets a product offers, preserving the distinction between
 * no document navigation and a document with only its top as a destination.
 * @param locale - Product interface language.
 * @param headings - Headings supplied in document order, or omitted if unsupported.
 * @param disabled - Whether the current target is locked.
 * @returns Available target modes and the ordered document options.
 */
export function projectLinkTargets(
  locale: string,
  headings?: readonly { readonly label: string; readonly value: string }[],
  disabled = false
) {
  const zh = locale === "zh-CN";
  const modes: { value: EditorLinkTargetMode; label: string; disabled: boolean }[] = [
    { value: "external", label: zh ? "链接" : "Link", disabled },
    { value: "bookmark", label: zh ? "书签" : "Bookmark", disabled }
  ];
  if (headings) modes.push({ value: "document", label: zh ? "文档顶端/标题" : "Document top/heading", disabled });
  const documents = headings ? [{ value: "top", label: zh ? "文档顶端" : "Document top" }, ...headings] : [];
  return { modes, documents };
}

/** @param locale Interface language.
 * @param names Current destinations in document order.
 * @param labels Optional human-readable aliases for generated names.
 * @returns The same field captions, guidance and bookmark destinations in both native renderers. */
export function projectLinkFields(locale: string, names: readonly string[], labels?: Readonly<Record<string, string>>) {
  const zh = locale === "zh-CN";
  const bookmark = zh ? "选择书签" : "Select a bookmark";
  return {
    text: zh ? "显示文本" : "Text to display",
    textHint: zh ? "留空则显示链接地址" : "Leave empty to display the link address",
    mode: zh ? "链接" : "Link",
    address: zh ? "链接地址" : "Link address",
    addressHint: zh ? "https://example.com 或 #书签" : "https://example.com or #bookmark",
    error: zh ? "请输入有效且安全的链接地址。" : "Enter a valid, safe link address.",
    document: zh ? "选择文档顶端或标题" : "Select document top or heading",
    bookmark,
    bookmarkHint: names.length ? bookmark : zh ? "当前文档没有可用书签" : "This document has no available bookmarks",
    options: names.map(name => ({ value: name, label: labels?.[name] ?? name }))
  };
}
