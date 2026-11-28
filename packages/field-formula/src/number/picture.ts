import type { FieldNumberPictureSection } from "../types";

/** @param text - One picture section. @returns Decoded literals and the single numeric slot run, or undefined. */
function compileSection(text: string): FieldNumberPictureSection | undefined {
  let prefix = "", suffix = "", slots = "", after = false;
  for (let i = 0; i < text.length;) {
    const character = text[i++]!;
    let literal = character;
    if (character === "'") {
      const end = text.indexOf("'", i); if (end < 0) return undefined;
      literal = text.slice(i, end); i = end + 1;
    } else if (/[0#.,]/u.test(character)) {
      if (after) return undefined;
      slots += character; continue;
    } else {
      // ECMA-376 §17.16.4.2 permits other characters as literals. Keep the
      // unimplemented truncation placeholder distinct from ordinary text.
      if (/[xX]/u.test(character)) return undefined;
    }
    if (slots) { after = true; suffix += literal; } else prefix += literal;
  }
  if (!slots) return prefix ? { prefix, suffix, whole: "", fraction: "", grouped: false } : undefined;
  if (!/^(?:#{0,13}0{1,14}|#,##0)(?:\.0*#{0,14})?$/u.test(slots)
    || slots.endsWith(".") || slots.replace(/[,\.]/gu, "").length > 28) return undefined;
  const [whole, fraction = ""] = slots.split(".");
  if (whole!.replace(/,/gu, "").length > 14 || fraction.length > 14) return undefined;
  return { prefix, suffix, whole: whole!.replace(/,/gu, ""), fraction, grouped: whole!.includes(",") };
}

/**
 * Validates all sign sections before any branch can be evaluated.
 * @param picture - Word numeric picture, with period decimal and comma grouping.
 * @returns One to three complete sections, or undefined for preserved-only syntax.
 */
export function compileFieldNumberPicture(picture: string): readonly FieldNumberPictureSection[] | undefined {
  if (!picture || picture.length > 256 || /[\\`{}"\u0000-\u001f\u007f]/u.test(picture)) return undefined;
  const raw: string[] = []; let quoted = false, from = 0;
  for (let i = 0; i < picture.length; i++) {
    if (picture[i] === "'") quoted = !quoted;
    else if (picture[i] === ";" && !quoted) { raw.push(picture.slice(from, i)); from = i + 1; }
  }
  raw.push(picture.slice(from));
  if (quoted || raw.length > 3) return undefined;
  // Unquoted signs are Word placeholders, not arbitrary literals. Admit only
  // the producer-proven sign branches; never invent a doubled negative prefix.
  if (raw.some((section, index) => {
    const unquoted = section.replace(/'[^']*'/gu, ""), signs = unquoted.match(/[+\-]/gu) ?? [];
    return signs.length > 0 && !(raw.length > 1 && signs.length === 1
      && (index === 0 && unquoted.startsWith("+") || index === 1 && unquoted.startsWith("-")));
  })) return undefined;
  const sections = raw.map(compileSection);
  return sections.every(section => section !== undefined) ? sections : undefined;
}
