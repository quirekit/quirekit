import type { QuireFontFaceName } from "./types";

/**
 * Weight words that end a legacy family name, keyed without spaces or hyphens.
 *
 * Office and OpenType name ID 1 list every non-RIBBI weight as its own family
 * (`Calibri Light`, `Noto Sans SC Black`). Semi-light (350) and extra-black
 * (950) round to the nearest hundred because every renderer parses `[1-9]00`.
 */
const weightBySuffix: ReadonlyMap<string, number> = new Map([
  ["thin", 100], ["hairline", 100],
  ["extralight", 200], ["ultralight", 200],
  ["light", 300], ["semilight", 300], ["demilight", 300],
  ["regular", 400], ["normal", 400], ["book", 400],
  ["medium", 500],
  ["semibold", 600], ["demibold", 600],
  ["bold", 700],
  ["extrabold", 800], ["ultrabold", 800],
  ["black", 900], ["heavy", 900], ["extrablack", 900], ["ultrablack", 900]
]);

/** Suffix spelling written for each non-RIBBI weight, matching Noto's static family names. */
const suffixByWeight: ReadonlyMap<number, string> = new Map([
  [100, "Thin"], [200, "ExtraLight"], [300, "Light"], [500, "Medium"],
  [600, "SemiBold"], [800, "ExtraBold"], [900, "Black"]
]);

/** Optional prefix word of a two-word weight suffix such as `Extra Light`. */
const weightPrefixes = new Set(["extra", "ultra", "semi", "demi"]);

/** Trailing word separated from the family by a space or hyphen. */
const trailingWordPattern = /^(.*\S)[\s-]+([\p{L}]+)$/u;

/**
 * Splits a legacy weight face name into its typographic family and weight.
 *
 * @param name - Font family name stored by a document.
 * @returns Base family and CSS weight, or null when no weight suffix is present.
 */
export function parseQuireFontFaceName(name: string): QuireFontFaceName | null {
  const trimmed = name.trim();
  const last = trailingWordPattern.exec(trimmed);
  if (last === null) return null;
  const [, head = "", word = ""] = last;
  const lower = word.toLocaleLowerCase("en-US");
  // A two-word suffix (`Extra Light`, `Semi-Bold`) consumes the prefix word as well.
  const previous = trailingWordPattern.exec(head);
  const compound = previous === null
    ? undefined
    : `${previous[2]!.toLocaleLowerCase("en-US")}${lower}`;
  if (
    previous !== null
    && compound !== undefined
    && weightPrefixes.has(previous[2]!.toLocaleLowerCase("en-US"))
    && weightBySuffix.has(compound)
  ) {
    return { family: previous[1]!, weight: weightBySuffix.get(compound)! };
  }
  const weight = weightBySuffix.get(lower);
  return weight === undefined ? null : { family: head, weight };
}

/**
 * Names the legacy weight face of a typographic family.
 *
 * Regular (400) and bold (700) stay on the family itself and are chosen by
 * the bold toggle, so they have no face name.
 *
 * @param family - Typographic family, e.g. `Noto Sans SC`.
 * @param weight - CSS weight, a multiple of 100.
 * @returns Face name such as `Noto Sans SC Light`, or null for 400, 700 and unknown weights.
 */
export function formatQuireFontFaceName(family: string, weight: number): string | null {
  const suffix = suffixByWeight.get(weight);
  const base = family.trim();
  return suffix === undefined || base.length === 0 ? null : `${base} ${suffix}`;
}
