import type { Node } from "@quirekit/pm-model";
import { Transform } from "@quirekit/pm-transform";
import type { Repairer, Validator, ValidatorScope } from "./types";

/**
 * Builds a validator that checks every node of one type.
 *
 * @param typeName - Node type name.
 * @param check - Returns a reason when the node is invalid.
 * @returns Validator.
 */
export function validateNodes(typeName: string, check: (node: Node) => string | null): Validator {
  return (doc: Node) => {
    let reason: string | null = null;
    doc.descendants((node) => {
      if (reason !== null) return false;
      if (node.type.name !== typeName) return true;
      reason = check(node);
      return false;
    });
    return reason;
  };
}

/**
 * Builds a repairer that replaces every node of one type its repair changes.
 *
 * @param typeName - Node type name.
 * @param repair - Returns a repaired node, the same node when it is fine, or null when it cannot be repaired.
 * @returns Repairer.
 */
export function repairNodes(typeName: string, repair: (node: Node) => Node | null): Repairer {
  return (doc) => {
    const replacements: Array<{ readonly pos: number; readonly node: Node; readonly next: Node }> = [];
    let failed = false;
    doc.descendants((node, pos) => {
      if (failed || node.type.name !== typeName) return !failed;
      const next = repair(node);
      if (next === null) failed = true;
      else if (next !== node && !next.eq(node)) replacements.push({ pos, node, next });
      return false;
    });
    if (failed || replacements.length === 0) return null;
    // Later nodes first, so earlier positions stay valid.
    const transform = new Transform(doc);
    for (const { pos, node, next } of replacements.reverse()) transform.replaceWith(pos, pos + node.nodeSize, next);
    return transform.doc;
  };
}

/**
 * Builds a validator from a document-level diagnostic scan that only rejects
 * problems the change introduced: a diagnostic key is new when the candidate
 * has more occurrences of it than the previous document.
 *
 * @param collect - Returns one key per problem found in a document; may throw, which counts as a problem.
 * @param scope - What a change must touch for the scan to run; omitted, it runs on every change.
 * @param reasons - Codes the diagnostics start with, for the reason registry.
 * @returns Validator.
 */
export function rejectNewDiagnostics(collect: (doc: Node) => readonly string[], scope?: ValidatorScope, reasons?: readonly string[]): Validator {
  const cache = new WeakMap<Node, Map<string, number>>();
  const count = (doc: Node): Map<string, number> => {
    let counts = cache.get(doc);
    if (counts !== undefined) return counts;
    counts = new Map();
    let keys: readonly string[];
    try { keys = collect(doc); } catch (error) { keys = [`throws:${error instanceof Error ? error.message : String(error)}`]; }
    for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
    cache.set(doc, counts);
    return counts;
  };
  return Object.assign((doc: Node, before: Node) => {
    const previous = count(before);
    for (const [key, times] of count(doc)) if (times > (previous.get(key) ?? 0)) return key;
    return null;
  }, { scope, reasons });
}
