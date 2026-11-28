import { quireDefaultFontSubstitutionRules } from "@quirekit/core";
import type { ClassicEditorStylesheetFontFace, ClassicStylesheetFontOwner, ClassicStylesheetRule } from "./types";

/** CSSOM rule type codes, read numerically so the scan also runs without a browser `CSSRule`. */
const importRule = 3, mediaRule = 4, fontFaceRule = 5;

/**
 * Reads the static faces the application mounts through `@font-face` rules, including imported and media-scoped
 * sheets, so exports can embed the faces the page draws with. Cross-origin sheets, variable weight ranges and faces
 * without a downloadable WOFF2/WOFF/TrueType/OpenType URL are skipped. Each face also lists the document family names it
 * stands in for under the editor's substitution rules, such as 仿宋 for Zhuque Fangsong.
 *
 * @param owner - Document whose style sheets mount the faces.
 * @returns One entry per face file, in style-sheet order.
 */
export function readClassicEditorStylesheetFontFaces(owner: ClassicStylesheetFontOwner): readonly ClassicEditorStylesheetFontFace[] {
  const faces: ClassicEditorStylesheetFontFace[] = [];
  const visit = (rules: Iterable<ClassicStylesheetRule> | undefined, base: string) => {
    for (const rule of rules ?? []) {
      if (rule.type === importRule) visit(readRules(rule.styleSheet), rule.styleSheet?.href ?? base);
      else if (rule.type === mediaRule) visit(rule.cssRules, base);
      else if (rule.type === fontFaceRule && rule.style !== undefined) {
        const face = readFace(rule.style, base);
        if (face !== undefined) faces.push(face);
      }
    }
  };
  for (const sheet of Array.from(owner.styleSheets)) visit(readRules(sheet), sheet.href ?? owner.baseURI);
  return Object.freeze(faces);
}

/**
 * @param sheet - Style sheet, possibly cross-origin.
 * @returns Its rules, or undefined when the browser withholds them.
 */
function readRules(sheet: { readonly cssRules?: Iterable<ClassicStylesheetRule> } | null | undefined): Iterable<ClassicStylesheetRule> | undefined {
  try {
    return sheet?.cssRules;
  } catch {
    return undefined;
  }
}

/**
 * @param style - Declaration block of one `@font-face` rule.
 * @param base - URL relative face sources resolve against.
 * @returns The face, or undefined for one an export cannot embed.
 */
function readFace(style: { getPropertyValue(name: string): string }, base: string): ClassicEditorStylesheetFontFace | undefined {
  const family = style.getPropertyValue("font-family").trim().replace(/^(["'])(.*)\1$/u, "$2");
  const weights = style.getPropertyValue("font-weight").trim().split(/\s+/u);
  const weight = weights[0] === "bold" ? 700 : weights[0] === "normal" || weights[0] === "" ? 400 : Number(weights[0]);
  const url = /url\((["']?)([^"')]+)\1\)\s*format\((["'])(?:woff2|woff|truetype|opentype)\3\)/u.exec(style.getPropertyValue("src"))?.[2];
  if (!family || weights.length > 1 || !Number.isFinite(weight) || url === undefined) return undefined;
  const unicodeRange = style.getPropertyValue("unicode-range").trim();
  const substitutes = quireDefaultFontSubstitutionRules
    .filter((rule) => rule.substitutes.some((name) => name.toLowerCase() === family.toLowerCase()))
    .map((rule) => rule.requestedFamily);
  return Object.freeze({
    family,
    weight,
    italic: /italic|oblique/u.test(style.getPropertyValue("font-style")),
    url: new URL(url, base).href,
    ...(unicodeRange === "" ? {} : { unicodeRange }),
    ...(substitutes.length === 0 ? {} : { acceptedSubstitutions: Object.freeze(substitutes) })
  });
}
