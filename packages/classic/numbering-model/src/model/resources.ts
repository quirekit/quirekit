import type { WordRegistryPlace, WordResource, WordResourceRecord } from "@quirekit/classic-paragraph-model";
import { v4 as uuidv4 } from "uuid";
import { resolveWordNumberingRegistry } from "./registry";

/** @param definition - Copied list definition. @param id - Its identity. @returns It, with levels linked only to styles the document has. */
function withoutLostStyles(definition: WordResourceRecord, id: string): object {
  const levels = Object.entries(definition.levels as Readonly<Record<string, WordResourceRecord>>).map(([key, level]) => {
    if (level.paragraphStyleId !== null) return [key, level];
    const { paragraphStyleId: _lost, ...rest } = level;
    return [key, rest];
  });
  return { ...definition, id, levels: Object.fromEntries(levels) as unknown };
}

/** @param field - Records of the registry. @returns Where they are. */
const kept = (field: "nums" | "abstractNums"): WordRegistryPlace =>
  ({ attribute: "wordNumberingRegistry", field, read: resolveWordNumberingRegistry });

/**
 * Lists travel with the paragraphs in them. A list the document already has under the same identity is reused only when it
 * is the same, so lists of two documents never merge by accident.
 * @param types - Paragraphs that can be numbered.
 * @returns Resources for `addWordResources()`.
 */
export function createWordNumberingResources(types: readonly string[]): readonly WordResource[] {
  return [
    { name: "numbering", kept: kept("nums"), usedBy: [{ nodes: types, at: ["wordNumbering", "numId"] }], copies: "shared", required: true,
      holds: [{ at: ["abstractNumId"], resource: "numbering-definition" }, { at: ["countsWith"], resource: "numbering-definition" },
        { at: ["splitFrom"], resource: "numbering" }],
      isRecord: value => typeof (value as { abstractNumId?: unknown }).abstractNumId === "string", fresh: () => `quirekit-num-${uuidv4()}` },
    { name: "numbering-definition", kept: kept("abstractNums"), usedBy: [], copies: "shared",
      holds: [{ at: ["levels", "*", "paragraphStyleId"], resource: "paragraph-style", tie: "loose" }], renew: withoutLostStyles,
      isRecord: value => typeof (value as { levels?: unknown }).levels === "object", fresh: () => `quirekit-abstract-${uuidv4()}` }
  ];
}
