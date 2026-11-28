import type { Node } from "@quirekit/pm-model";
import { diffDocuments } from "../diff/docs";
import type { Delta } from "../types";
import type { Validator, ValidatorContext } from "./types";

/**
 * Checks a whole document, as a periodic snapshot does (4.1): schema
 * validity, then every validator against the previous snapshot.
 *
 * @param doc - Document.
 * @param before - Document of the previous snapshot.
 * @param validators - Domain checks.
 * @returns Reason of the first failure, or null.
 */
export function auditDocument(doc: Node, before: Node, validators: readonly Validator[]): string | null {
  try { doc.check(); } catch (error) { return `schema: ${error instanceof Error ? error.message : String(error)}`; }
  for (const validator of validators) {
    const reason = validator(doc, before, checkContext(before, doc));
    if (reason !== null) return reason;
  }
  return null;
}

/**
 * Validator context for a check outside a submission, such as a snapshot
 * audit or a test replaying the log: no actor, and the change diffed only
 * when a validator reads it.
 *
 * @param before - Earlier document.
 * @param doc - Document checked.
 * @returns Context.
 */
export function checkContext(before: Node, doc: Node): ValidatorContext {
  let change: Delta | undefined;
  return { actor: null, get change() { return change ??= diffDocuments(doc.type.schema, before, doc); } };
}
