import { readExportTemplate, resolveExportTemplate, type ExportTemplateReference } from "@quirekit/export-template";
import { linkifyTextLinks } from "@quirekit/msfe-link";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { createFileIntent, commitFileImport } from "../../vue/files/intent";
import type { MdFileIntent, MdFileMode, MdImportAction } from "../../vue/files/types";
import { getMdCommentsBridge } from "../../vue/comments/bridge";
import type { MdFileConversion, MdFileHost } from "../types";

/**
 * @param editor - Owner of the source and mapped anchors.
 * @param mode - Explicit file command.
 * @param id - Format chosen from installed exporters.
 * @param host - Installed converters and styles.
 * @param selected - Current style, independent of document content.
 * @returns Immutable capture for the lifetime of the user's review, if allowed.
 */
export function captureMdFile(editor: MsfeEditor, mode: MdFileMode, id: string | undefined, host: MdFileHost,
  selected: ExportTemplateReference): MdFileIntent | undefined {
  const exporter = mode === "formatExport" ? host.exporters?.find(item => item.id === id) : undefined;
  if (mode === "formatExport" ? !exporter : mode !== "markdownImport" && !host.docx) return;
  const next = createFileIntent(editor, mode);
  return next ? { ...next, ...(exporter ? { exporter } : {}), ...((mode === "wordExport" || exporter) && host.templates ? {
    templateReference: { ...selected }, templateProvider: host.templates,
  } : {}) } : undefined;
}

/** @param input - One review attempt. @returns A preview or template failure. Never downloads or commits directly. */
export async function convertMdFile(input: MdFileConversion) {
  const { intent, policy, converter, features, file, signal } = input;
  let template = policy.template, templateName: string | undefined;
  if (!file && intent.templateReference && intent.templateProvider) {
    try {
      const selected = await readExportTemplate(intent.templateProvider, intent.templateReference, signal);
      template = resolveExportTemplate(selected.style);
      if (selected.id !== "quirekit-default") templateName = selected.name;
    } catch { return { unavailable: true as const }; }
  }
  signal.throwIfAborted();
  const request = { policy: { ...policy, ...(template ? { template: resolveExportTemplate(template) } : {}) }, features, signal };
  if (file) {
    if (!converter) throw new Error("Word converter is not installed.");
    const data = new Uint8Array(await file.arrayBuffer());
    signal.throwIfAborted();
    return { result: await converter.importDocx(data, request), templateName };
  }
  // Rewrite links against the snapshot, even if the host document changed during style lookup.
  const source = intent.state ? await linkifyTextLinks(intent.state, signal) : intent.markdown;
  signal.throwIfAborted();
  if (intent.exporter) return { result: await intent.exporter.export(source, request, { signal, ownerDocument: input.ownerDocument }), templateName };
  if (!converter) throw new Error("Word converter is not installed.");
  return { result: await converter.exportDocx(source, request), templateName };
}

/**
 * @param editor - Source owner and optional review bridge.
 * @param intent - Original whole-document guard.
 * @param body - Reviewed draft.
 * @param action - Replace or append.
 * @param current - Whether this operation still owns the task.
 * @returns Whether both source and any stand-off review marks were accepted.
 */
export async function applyMdImport(editor: MsfeEditor, intent: MdFileIntent, body: string, action: MdImportAction, current: () => boolean) {
  const review = await (getMdCommentsBridge(editor)?.readReview(body) ?? Promise.resolve(null)).catch(() => null);
  if (!current() || !commitFileImport(editor, intent, review?.markdown ?? body, action)) return false;
  review?.merge();
  return true;
}
