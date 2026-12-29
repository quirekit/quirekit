import type { VersionStore } from "@quirekit/edit-history";

/**
 * @param versions - Host with permission to read version data.
 * @param documentId - Document to which the preview or restore belongs.
 * @param id - Requested record identity.
 * @returns Only a matching Markdown record, or an unavailable/unsupported reason.
 */
export async function readMdVersion(versions: Pick<VersionStore, "read">, documentId: string, id: string) {
  const found = await versions.read(id);
  if (!found || found.record.documentId !== documentId || found.record.id !== id) return "missing";
  if (found.content.format !== "markdown") return "format";
  return found;
}

/** @param content - Stored UTF-8 text. @returns Markdown in the editor's line-break convention. */
export function mdVersionSource(content: string): string {
  return content.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}
