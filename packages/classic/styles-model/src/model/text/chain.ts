import type { WordStyleTextProperties, WordStyleToggle } from "./types";
import { hasWordStyleAbsoluteToggle } from "./toggles";

/** Absolute fields that stand for one toggle family; glyph effects share one list and are kept. */
const absoluteFields: Readonly<Partial<Record<WordStyleToggle, keyof WordStyleTextProperties>>> = {
  bold: "fontWeight", italic: "fontStyle", boldCs: "fontWeightComplexScript", italicCs: "fontStyleComplexScript",
  allCaps: "textTransform", smallCaps: "fontVariantCaps", hidden: "hidden", strike: "strike", doubleStrike: "doubleStrike"
};

/** Every toggle family, in a stable order. */
const toggleNames: readonly WordStyleToggle[] = ["bold", "italic", "boldCs", "italicCs", "allCaps", "smallCaps",
  "strike", "doubleStrike", "outline", "shadow", "emboss", "imprint", "hidden"];

/**
 * Resolves toggle families inside one `basedOn` chain by override: the nearest
 * style that sets a family, as a toggle or an absolute value, decides it, and
 * ancestors' settings of that family are dropped. Toggling against the
 * inherited state then happens only across style kinds (document defaults,
 * table, paragraph and character styles), as Word does.
 *
 * @param baseToLeaf - Text deltas of one chain, ancestor first.
 * @returns The same deltas with shadowed toggle settings removed.
 */
export function overrideWordStyleChainToggles(baseToLeaf: readonly WordStyleTextProperties[]): WordStyleTextProperties[] {
  const decided = new Set<WordStyleToggle>();
  const result: WordStyleTextProperties[] = [];
  for (let index = baseToLeaf.length - 1; index >= 0; index -= 1) {
    const source = baseToLeaf[index]!;
    const setHere = toggleNames.filter((name) => source.toggles?.[name] !== undefined || hasWordStyleAbsoluteToggle(source, name));
    const shadowed = setHere.filter((name) => decided.has(name));
    if (shadowed.length === 0) result[index] = source;
    else {
      const text: Record<string, unknown> = { ...source };
      const toggles = { ...source.toggles };
      for (const name of shadowed) {
        delete toggles[name];
        const field = absoluteFields[name];
        if (field !== undefined) delete text[field];
      }
      if (Object.keys(toggles).length) text.toggles = toggles; else delete text.toggles;
      result[index] = text as WordStyleTextProperties;
    }
    for (const name of setHere) decided.add(name);
  }
  return result;
}
