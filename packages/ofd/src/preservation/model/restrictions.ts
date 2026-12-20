import { sourceChild } from "../xml/parse";
import type { SourceElement } from "../xml/types";

/**
 * Computes conservative editing restrictions from document permission metadata.
 * @param document - Standard Document element.
 * @returns Reasons an unverified source must remain read-only.
 */
export function documentRestrictions(document: SourceElement): string[] {
  const permissions = sourceChild(document, "Permissions");
  if (!permissions) {
    return [];
  }

  const restrictions: string[] = [];
  const edit = sourceChild(permissions, "Edit")?.text.trim();

  if (edit !== undefined && edit !== "true" && edit !== "1") {
    restrictions.push("Document Edit permission does not allow changes.");
  }
  if (sourceChild(permissions, "ValidPeriod")) {
    restrictions.push("Time-dependent permissions require a host policy.");
  }
  return restrictions;
}
