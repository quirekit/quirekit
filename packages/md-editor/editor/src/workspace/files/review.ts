import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdDocxDiagnostic } from "../../docx/types";
import { mdExportFileName } from "../../vue/files/name";
import type { MdFileIntent, MdFileMode, MdImportAction } from "../../vue/files/types";
import type { MdFileConversion } from "../types";
import { applyMdImport, convertMdFile } from "./convert";
import type { MdFilePreview } from "./types";

/**
 * @param mode - Import or export selected at the start of this review.
 * @returns A dialog-scoped store. Both adapters observe the same immutable snapshots.
 */
export function createMdFileReview(mode: MdFileMode) {
  const plain = mode === "markdownImport", importing = plain || mode === "wordImport";
  const empty: MdFilePreview = { ready: plain, busy: false, body: "", diagnostics: [] };
  let current = empty, operation: AbortController | undefined;
  const listeners = new Set<() => void>();
  /** @param update - Request a fresh snapshot. @returns Remove this subscriber. */
  function subscribe(update: () => void) {
    listeners.add(update);
    return () => { listeners.delete(update); };
  }
  /** @param preview - Publish source and conversion metadata atomically. */
  function publish(preview: MdFilePreview) {
    current = preview;
    listeners.forEach(listener => listener());
  }
  /** A file read itself is not abortable. Checking the signal also discards its late result. */
  function cancel() { operation?.abort(); }
  /** @param body - Local changes to a completed draft. */
  function edit(body: string) {
    if (current.ready && !current.busy && importing) publish({ ...current, body });
  }
  /**
   * @param task - Captured conversion settings and the latest explicitly selected template.
   * @param file - Local file. Omission during import clears the selection.
   * @returns Completion of preview generation only.
   */
  async function load(task: Omit<MdFileConversion, "signal" | "file">, file?: File): Promise<void> {
    cancel();
    if (importing && !file) { publish(empty); return; }
    operation = new AbortController();
    const { signal } = operation;
    publish({ ...empty, ready: false, busy: true });
    try {
      if (plain && file) {
        const source = await file.text();
        if (!signal.aborted) publish({ ...empty, body: source.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n") });
        return;
      }
      const preview = await convertMdFile({ ...task, signal, file });
      if (signal.aborted) return;
      if (!preview.result) { publish({ ...empty, error: "unavailableExportStyle" }); return; }
      const { result, templateName } = preview;
      publish({ ready: true, busy: false, diagnostics: result.diagnostics,
        ...("markdown" in result ? { body: result.markdown } : { body: "", data: result.data }),
        ...(templateName !== undefined && { templateName }),
        ...("pageCount" in result && typeof result.pageCount === "number" && { pages: result.pageCount }) });
    } catch (cause) {
      if (signal.aborted) return;
      const diagnostics: readonly MdDocxDiagnostic[] = cause instanceof Error && "diagnostics" in cause && Array.isArray(cause.diagnostics)
        ? cause.diagnostics : [];
      publish({ ...empty, ready: false, diagnostics, error: plain ? "fileError" :
        task.policy.lossPolicy === "strict" && diagnostics.length ? "wordStrictError" : "conversion" });
    }
  }
  /**
   * @param editor - Canonical source owner.
   * @param intent - Whole-document guard captured before the read.
   * @param action - Explicit replacement or append.
   * @returns Whether the dialog can close after one transaction.
   */
  async function apply(editor: MsfeEditor, intent: MdFileIntent, action: MdImportAction): Promise<boolean> {
    const draft = current;
    if (!importing || !draft.ready || draft.busy || draft.error || !draft.body.trim()) return false;
    cancel();
    operation = new AbortController();
    const { signal } = operation;
    publish({ ...draft, busy: true });
    const committed = await applyMdImport(editor, intent, draft.body, action, () => !signal.aborted);
    if (signal.aborted) return false;
    if (!committed) publish({ ...draft, error: "rejected" });
    return committed;
  }
  return { importing, word: !plain, read: () => current, subscribe, load, edit, apply, cancel };
}

/**
 * @param editor - Supplies the active document realm and safe filename.
 * @param preview - Accepted snapshot. Never reconvert the live source at download time.
 * @param format - MIME type and extension of the installed converter.
 * @returns Whether the browser received the download.
 */
export function downloadMdArtifact(editor: MsfeEditor, preview: MdFilePreview, format: { mime: string; extension: string }): boolean {
  if (!preview.ready || preview.busy || !preview.data) return false;
  const link = editor.element.ownerDocument.createElement("a");
  const url = URL.createObjectURL(new Blob([Uint8Array.from(preview.data)], { type: format.mime }));
  link.href = url;
  link.download = mdExportFileName(editor, format.extension);
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}
