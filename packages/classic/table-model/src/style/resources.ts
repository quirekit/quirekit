import type { WordResource } from "@quirekit/classic-paragraph-model";
import { resolveWordTableStyleRegistry } from "./catalog/registry";

/**
 * A table style travels with its table, and where the receiving document has one of that name, the table takes that one's
 * look.
 * @param tableNodeName - Table node name.
 * @returns Resources for `addWordResources()`.
 */
export function createWordTableStyleResources(tableNodeName: string): readonly WordResource[] {
  return [{
    name: "table-style", kept: { attribute: "wordTableStyleRegistry", field: "styles", read: resolveWordTableStyleRegistry },
    usedBy: [{ nodes: [tableNodeName], at: ["tableStyle"] }], copies: "alike",
    label: style => String(style.name).toLowerCase().replace(/\s/gu, ""),
    holds: [{ at: ["basedOn"], resource: "table-style" }],
    isRecord: value => typeof (value as { name?: unknown }).name === "string" && typeof (value as { base?: unknown }).base === "object",
    renew: (record, id) => ({ ...record, id, isDefault: false })
  }];
}
