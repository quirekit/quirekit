import type { WordRegistryPlace, WordResource, WordResourceRecord } from "@quirekit/classic-paragraph-model";
import { resolveWordParagraphStyleRegistry } from "./registry";
import { isWordNamedCharacterStyle, isWordNamedParagraphStyle } from "./validation";

/** Paragraph and character styles are kept in one document attribute and share their identifiers. */
const attribute = "wordStyleRegistry";

/** @param field - Family of the styles. @returns Where they are. */
const kept = (field: "styles" | "characterStyles"): WordRegistryPlace => ({ attribute, field, read: resolveWordParagraphStyleRegistry });

/** @param style - Style. @returns Its name as Word compares it, without regard to case and spaces. */
const label = (style: WordResourceRecord): string => String(style.name).toLowerCase().replace(/\s/gu, "");

/**
 * Styles travel with the content that names them. Where the receiving document has a style of that name, the content takes
 * that one's look; a style it lacks comes along with those it is based on, the character style it is paired with and the
 * list it puts paragraphs in.
 * @param types - Paragraphs that can have a style.
 * @returns Resources for `addWordResources()`.
 */
export function createWordStyleResources(types: readonly string[]): readonly WordResource[] {
  return [
    { name: "paragraph-style", kept: kept("styles"), usedBy: [{ nodes: types, at: ["wordParagraph", "styleId"] }],
      copies: "alike", label, idsWith: "character-style", isRecord: isWordNamedParagraphStyle,
      holds: [{ at: ["basedOn"], resource: "paragraph-style" }, { at: ["next"], resource: "paragraph-style", tie: "loose" },
        { at: ["link"], resource: "character-style", tie: "pair" }, { at: ["numbering", "numId"], resource: "numbering" }],
      renew: (record, id) => ({ ...record, id, default: false }) },
    { name: "character-style", kept: kept("characterStyles"), usedBy: [{ nodes: [], marks: ["wordCharacterStyle"], at: ["styleId"] }],
      copies: "alike", label, idsWith: "paragraph-style", isRecord: isWordNamedCharacterStyle,
      holds: [{ at: ["basedOn"], resource: "character-style" }, { at: ["link"], resource: "paragraph-style", tie: "pair" }],
      renew: (record, id) => ({ ...record, id, default: false }) }
  ];
}
