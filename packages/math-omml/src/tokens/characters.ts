import { mathSymbolCommands, parseMathLatex } from "@quirekit/math";

/** Characters written as escapes in math mode, and spaces mapped to the nearest spacing command. */
const escapes: Readonly<Record<string, string>> = {
  "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$", "%": "\\%", "&": "\\&", "_": "\\_", "\\": "\\backslash ", "\u2032": "'",
  "\u2212": "-",
  " ": "\\ ", "\u00A0": "\\ ", "\u2003": "\\quad ", "\u3000": "\\quad ", "\u2001": "\\quad ",
  "\u2002": "\\enspace ", "\u2000": "\\enspace ", "\u2007": "\\enspace ",
  "\u2004": "\\;", "\u2005": "\\;", "\u205F": "\\:", "\u2008": "\\:", "\u2009": "\\,", "\u2006": "\\,", "\u200A": "\\,", "\u202F": "\\,"
};

/** Characters without width or meaning in a formula. */
const invisible = /^[\u00AD\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF\p{Cc}\p{Cs}]$/u;

/** Unicode symbol → command, preferring the first spelling declared by the grammar. */
const symbolCommands = new Map<string, string>();
for (const [command, value] of Object.entries(mathSymbolCommands)) if (!symbolCommands.has(value)) symbolCommands.set(value, command);

/** Characters the grammar accepts literally, memoized per character. */
const literal = new Map<string, boolean>();

/**
 * Checks that the grammar reads a character as itself.
 * @param character - Unicode scalar.
 * @returns Whether it can be written literally.
 */
function isLiteral(character: string): boolean {
  let accepted = literal.get(character);
  if (accepted === undefined) {
    const parsed = parseMathLatex(character);
    const only = parsed.ok && parsed.document.root.children.length === 1 ? parsed.document.root.children[0]! : undefined;
    accepted = only?.kind === "symbol" && only.value === character;
    literal.set(character, accepted);
  }
  return accepted;
}

/**
 * Writes one math-mode character.
 * @param character - Unicode scalar.
 * @returns LaTeX source, or undefined for a character that takes no place in a formula.
 */
export function mathCharacter(character: string): string | undefined {
  const escaped = escapes[character];
  if (escaped !== undefined) return escaped;
  if (/^[A-Za-z0-9+\-=<>()[\],.;:!?/|*']$/u.test(character)) return character;
  if (/^[\t\n\r\u0085\u2028\u2029]$/u.test(character)) return "\\ ";
  if (invisible.test(character)) return undefined;
  const command = symbolCommands.get(character);
  if (command !== undefined) return `\\${command} `;
  return isLiteral(character) ? character : "\\ ";
}

/** Text-mode escapes. */
const textEscapes: Readonly<Record<string, string>> = {
  "{": "\\{", "}": "\\}", "#": "\\#", "$": "\\$", "%": "\\%", "&": "\\&", "_": "\\_",
  "\\": "\\textbackslash{}", "^": "\\textasciicircum{}", "~": "\\textasciitilde{}", "\u00A0": " "
};

/**
 * Writes one text-mode character.
 * @param character - Unicode scalar.
 * @returns LaTeX source, or undefined for an invisible character.
 */
export function textCharacter(character: string): string | undefined {
  if (/^\s$/u.test(character) && character !== "\uFEFF") return " ";
  return invisible.test(character) ? undefined : textEscapes[character] ?? character;
}
