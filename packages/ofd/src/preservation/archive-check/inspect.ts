import type { SourceBase } from "../model/types";
import { readArchiveFacts } from "./facts";
import { decideArchiveItems } from "./rules";
import type { OFDArchiveCheck } from "./types";

/**
 * Checks a package against the long-term preservation rules of GB/T 42133-2022: every requirement with its clause and
 * outcome, recommendations apart, and items that need evidence from outside the file marked as such.
 * @param base - Source graph with every edit applied.
 * @returns The check.
 */
export function inspectSourceArchive(base: SourceBase): OFDArchiveCheck {
  return Object.freeze({
    declared: base.documentType === "OFD-A",
    items: Object.freeze(decideArchiveItems(readArchiveFacts(base)))
  });
}
