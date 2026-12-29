import type { CollabRule } from "@quirekit/collab-contract";

/**
 * Collaboration rules of numbering: lists created at the same time are merged.
 *
 * @returns Rules for `addCollabRules()`.
 */
export function createWordNumberingCollabRules(): readonly CollabRule[] {
  return [
    { kind: "version", version: "3" },
    { kind: "root", attribute: "wordNumberingRegistry", strategy: "merge" }
  ];
}
