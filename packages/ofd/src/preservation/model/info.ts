import { sourceDocumentBody } from "../document-info/read";
import { sourceChild } from "../xml/parse";
import type { SourceBase } from "./types";

/**
 * Reads the declared producer of one document from its DocBody information.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Trimmed Creator text, or undefined when absent.
 */
export function readSourceCreator(base: SourceBase, documentPath: string): string | undefined {
  if (!base.documents.has(documentPath)) return undefined;
  const info = sourceChild(sourceDocumentBody(base, documentPath), "DocInfo");
  return (info && sourceChild(info, "Creator")?.text.trim()) || undefined;
}
