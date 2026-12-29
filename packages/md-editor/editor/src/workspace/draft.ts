import { isSafeDestination, type MsfeEditor } from "@quirekit/msfe-core";
import { editMdDestination, mdDestinationSource } from "../commands/destination";
import { commitMdPreview } from "../vue/dialogs/intent";
import type { MdDialogIntent } from "../vue/dialogs/types";

/**
 * @param intent - Original mapped source and editable fields.
 * @param url - Entered destination.
 * @param label - Current image alternative or link text.
 * @param title - Optional Markdown title.
 * @returns A minimal patch preserving an untouched rich label and title.
 */
export function mdDestinationPatch(intent: MdDialogIntent, url: string, label: string, title: string) {
  const changeLabel = intent.editableLabel !== false && label !== intent.label || intent.kind === "image" && !intent.existing;
  return { url: url.trim(), ...(changeLabel ? { label } : {}), ...(title !== intent.title ? { title } : {}) };
}

/**
 * @param editor - Canonical source owner.
 * @param intent - Mapped selection or adjacent insertion writer.
 * @param url - Entered destination.
 * @param label - Current image alternative or link text.
 * @param title - Optional Markdown title.
 * @returns Localized failure identifier, absent after one accepted transaction.
 */
export function saveMdDestination(editor: MsfeEditor, intent: MdDialogIntent, url: string, label: string, title: string) {
  const target = intent.anchor.target(), image = intent.kind === "image";
  if (!target || editor.state.readOnly) return "conflict";
  const patch = mdDestinationPatch(intent, url, label, title);
  if (!patch.url || !isSafeDestination(patch.url, image)) return "invalidUrl";
  if (!image && intent.existing && intent.editableLabel !== false && !label.trim()) return "linkTextRequired";
  if (intent.insert) {
    const source = mdDestinationSource(image, { ...patch, label });
    return source && intent.insert(source) ? undefined : "rejected";
  }
  return editor.run(editMdDestination(image, patch), target).ok ? undefined : "rejected";
}

/**
 * @param editor - Current Markdown owner.
 * @param intent - Mapped inline or display equation.
 * @param latex - Formula accepted by the structural editor.
 * @returns Localized failure identifier, absent on commit.
 */
export function saveMdFormula(editor: MsfeEditor, intent: MdDialogIntent, latex: string) {
  if (!intent.anchor.target() || editor.state.readOnly) return "conflict";
  if (intent.kind === "inlineMath" && /\n|(?<!\\)\$/u.test(latex)) return "inlineMathSingleLine";
  return commitMdPreview(editor, intent, latex) ? undefined : "rejected";
}


/**
 * @param editor - Source owner at the revision shown by the task.
 * @param intent - Captured link or image occurrence.
 * @param url - Edited destination.
 * @param label - Current text, which may be a read-only projection of formatted Markdown.
 * @param title - Optional title.
 * @returns Shared field errors, permission and whether pressing Enter may submit.
 */
export function mdDestinationStatus(editor:MsfeEditor,intent:MdDialogIntent,url:string,label:string,title:string) {
  const target = intent.anchor.target();
  const unavailable = !target || !editor.can(() => ({}),target);
  const patch = mdDestinationPatch(intent,url,label,title);
  const invalidUrl = invalidMdAddress(patch.url,intent.kind === "image");
  const invalidLabel = intent.kind === "link" && intent.existing && intent.editableLabel !== false && !label.trim();
  const canSubmit = !unavailable && !!patch.url && !invalidUrl && !invalidLabel
    && !Object.values(patch).some(value => /[\r\n]/u.test(value));
  return {unavailable,invalidUrl,invalidLabel,canSubmit};
}


/**
 * @param value - Editable address before submitting the entire destination.
 * @param image - Whether the field is for an image.
 * @returns Whether the current nonempty address violates the source policy.
 */
export function invalidMdAddress(value: string, image: boolean): boolean {
  const url = value.trim();
  return !!url && !isSafeDestination(url,image);
}
