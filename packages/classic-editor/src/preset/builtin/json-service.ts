import type { QuireJSONContent } from "@quirekit/core";
import type { ClassicEditorImportContext, ClassicEditorImportExportService, ClassicEditorMediaServices } from "../../types";
import { inlineSourcePartAssets } from "./json-source-parts";

/** Default JSON service used by the product file menu. */
export const classicEditorJsonService: ClassicEditorImportExportService = {
  id: "json",
  label: { "zh-CN": "QuireKit JSON", en: "QuireKit JSON" },
  format: { id: "json", extensions: [".json"], mimeTypes: ["application/json"] },
  import: (context, input) => readClassicJson(context, input.data),
  export: writeClassicJson
};

/**
 * @param context - Current session and guarded document replacement.
 * @param data - Text or original UTF-8 bytes.
 */
export async function readClassicJson(
  context: Pick<ClassicEditorImportContext, "editor" | "openDocument" | "prepareDocument" | "commit" | "locale">,
  data: Uint8Array | string
): Promise<void> {
  const text = typeof data === "string" ? data : new TextDecoder().decode(data);
  const content: unknown = JSON.parse(text);
  // The core also accepts plain text and empty content. Opening a file must
  // never turn arbitrary JSON into a successful replacement of the draft.
  if (!isDocumentJson(content)) throw new Error(context.locale === "en" ? "Invalid document" : "文档格式无效");
  const opened = context.openDocument?.(content) ?? content;
  await context.prepareDocument?.(opened);
  context.commit(() => context.editor.commands.replaceDocument(opened, { errorOnInvalidContent: true }));
}

/**
 * @param context - Document and its host media repository.
 * @returns JSON with preserved source parts resolved before the host releases them.
 */
export async function writeClassicJson(context: {
  editor: ClassicEditorImportContext["editor"]; instance: { media: ClassicEditorMediaServices }
}) {
  const document = await inlineSourcePartAssets(context.editor.getJSON(), context.instance.media.resolver);
  return { data: JSON.stringify(document, null, 2), fileName: "document.quirekit.json", mimeType: "application/json" };
}

/** @param content - Parsed editor content. @returns Whether it is a canonical JSON document node. */
function isDocumentJson(content: unknown): content is QuireJSONContent {
  return typeof content === "object" && content !== null && !Array.isArray(content) && "type" in content && content.type === "doc";
}
