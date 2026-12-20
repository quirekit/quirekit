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
