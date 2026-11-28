import { resolveSourceLocation } from "../archive";
import { sourceChild, sourceChildren } from "../xml/parse";
import type { SourceBase } from "./types";

/**
 * Reads the declared producer of one document from its DocBody information.
 * @param base - Current source graph.
 * @param documentPath - Document entry.
 * @returns Trimmed Creator text, or undefined when absent.
 */
export function readSourceCreator(base: SourceBase, documentPath: string): string | undefined {
  const root = base.xml.get("OFD.xml")?.root;
  const body =
    root &&
    sourceChildren(root, "DocBody").find(node => {
      const location = sourceChild(node, "DocRoot")?.text.trim();
      return location !== undefined && resolveSourceLocation("OFD.xml", location) === documentPath;
    });
  const info = body && sourceChild(body, "DocInfo");
  return (info && sourceChild(info, "Creator")?.text.trim()) || undefined;
}
