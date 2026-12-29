import { syntaxTree } from "@quirekit/cm-language";
import { readCodeBody } from "@quirekit/incremark-core";
import { readCodeLanguages, type MsfeEditor, type MsfeNodeViewProps, type SourceCodeLanguages } from "@quirekit/msfe-core";
import type { CodeBlockAttributes } from "@quirekit/msfe-code-block";
import { mdEditorMessages } from "../vue/messages";
import type { MdEditorLocale } from "../types";
import { mdCodeLanguages } from "./languages";

/**
 * @param current - Fence language as written, including optional aliases.
 * @param locale - Host control language.
 * @param catalog - Metadata from the source owner, including an explicit empty catalog.
 * @returns One choice per language and a source-specific choice for an unknown identifier.
 */
export function codeLanguageItems(current: string, locale: MdEditorLocale, catalog?: SourceCodeLanguages) {
  const spelling = current.toLowerCase();
  const active = catalog ? catalog.resolve(current) : mdCodeLanguages.find(entry =>
    entry.name.toLowerCase() === spelling || entry.aliases?.some(alias => alias.toLowerCase() === spelling));
  const items = [{ value: "language:", label: mdEditorMessages[locale].plain, language: "" }];
  if (current && !active) items.push({ value: `language:${current}`, label: current, language: current });
  for (const entry of catalog?.entries ?? mdCodeLanguages) {
    // Re-selecting an alias must retain the original spelling without showing two identical menu rows.
    const language = entry === active ? current : entry.name;
    items.push({ value: `language:${language}`, label: entry.label ?? entry.name, language });
  }
  return items;
}

/**
 * @param nodeView - Mapped source identity with codec validation.
 * @param value - Committed item identity, including an empty language.
 * @param locale - Language for a rejected edit.
 * @param catalog - The same finite catalog used to render the picker.
 */
export function setCodeLanguage(nodeView: MsfeNodeViewProps<CodeBlockAttributes>, value: string | undefined,
  locale: MdEditorLocale, catalog?: SourceCodeLanguages): void {
  const item = codeLanguageItems(nodeView.attrs.language, locale, catalog).find(item => item.value === value);
  if (nodeView.readOnly || !nodeView.getRange() || !item) throw new Error(mdEditorMessages[locale].conflict);
  const result = nodeView.updateAttributes({ language: item.language });
  if (!result.ok) throw new Error(mdEditorMessages[locale].rejected);
}

/**
 * @param editor - Live Markdown editor at the time of the copy gesture.
 * @param nodeView - Current fence control.
 * @returns Only the requested code body, with no serialization on ordinary input.
 */
export function readMdCode(editor: MsfeEditor | null | undefined, nodeView: MsfeNodeViewProps<CodeBlockAttributes>): string {
  const state = editor?.state, range = nodeView.getRange();
  if (!state || !range) return "";
  let node = syntaxTree(state).resolveInner(range.from, 1);
  while (node.name !== "FencedCode" && node.parent) node = node.parent;
  return node.name === "FencedCode" ? readCodeBody(state, node) : "";
}

/**
 * @param editor - Mounted source owner, absent for a standalone node view.
 * @param nodeView - Current fence control and validated source operations.
 * @param locale - Product language.
 * @returns Shared desktop and touch picker, validated against the document's exact parser configuration.
 */
export function mdCodePicker(editor: MsfeEditor | null | undefined, nodeView: MsfeNodeViewProps<CodeBlockAttributes>, locale: MdEditorLocale) {
  const current = nodeView.attrs.language;
  const catalog = editor ? readCodeLanguages(editor.state) : undefined;
  const items = codeLanguageItems(current, locale, catalog);
  const selected = items.find(item => item.language === current)!;
  /** @param value - One visible option. @param signal - Cancellation from the mobile task owner. */
  function select(value: string | undefined, signal?: AbortSignal) {
    if (signal?.aborted) throw new Error(mdEditorMessages[locale].conflict);
    setCodeLanguage(nodeView, value, locale, catalog);
  }
  return { items, selected, select };
}
