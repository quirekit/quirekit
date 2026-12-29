import type { OmmlElement } from "../types";
import { child, childrenOf, elementsOf, tagOf, toggle, valueOf } from "../decode/nodes";
import { mathCharacter, textCharacter } from "./characters";
import { isMark } from "./classify";
import { objectLatex } from "./object";
import type { DecodeScope, OmmlRunRecord, OmmlTextHolder, OmmlToken } from "./types";

/** Font commands by `m:scr`, then by `m:sty` (empty when absent). */
const fonts: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "": { "": "", p: "mathrm", b: "mathbf", bi: "boldsymbol", i: "mathit" },
  "double-struck": { "": "mathbb", p: "mathbb", b: "mathbb", bi: "mathbb", i: "mathbb" },
  script: { "": "mathcal", p: "mathcal", i: "mathcal", b: "mathbfcal", bi: "mathbfcal" },
  fraktur: { "": "mathfrak", p: "mathfrak", i: "mathfrak", b: "mathbffrak", bi: "mathbffrak" },
  "sans-serif": { "": "mathsfit", p: "mathsf", i: "mathsfit", b: "mathbfsf", bi: "mathbfsfit" },
  monospace: { "": "mathtt", p: "mathtt", i: "mathtt", b: "mathtt", bi: "mathtt" }
};

/** Commands that hold text instead of mathematics. */
const textFonts = new Set(["text", "textbf", "textit"]);

/**
 * Reports whether a font command switches to text mode.
 * @param font - Command name.
 * @returns Whether its content is text.
 */
export function isTextFont(font: string): boolean {
  return textFonts.has(font);
}

/**
 * Resolves the font command of a run from its math properties.
 * @param run - Run element.
 * @param word - Effective `w:rPr` of the text.
 * @returns Command name, empty for ordinary math italic.
 */
function fontOf(run: OmmlElement, word: OmmlElement | undefined): string {
  const style = child(run, "m:rPr");
  const sty = valueOf(child(style, "m:sty")) ?? "", scr = valueOf(child(style, "m:scr")) ?? "";
  if (tagOf(run) === "w:r" || toggle(style, "m:nor") === true) {
    // Word formats normal text with its own bold and italic; the math style is only written by LaTeX input.
    if (sty === "b" || sty === "bi" || toggle(word, "w:b") === true) return "textbf";
    return sty === "i" || toggle(word, "w:i") === true && child(style, "m:nor") !== undefined ? "textit" : "text";
  }
  return (fonts[scr] ?? fonts[""]!)[sty] ?? "";
}

/**
 * Splits one run into characters, marks and kept objects.
 * @param run - `m:r` or `w:r`.
 * @param path - Transparent wrappers around the run.
 * @param scope - Decoding switches.
 * @returns Tokens; a run without content is one mark so it is written back.
 */
export function runTokens(run: OmmlElement, path: readonly OmmlElement[], scope: DecodeScope): readonly OmmlToken[] {
  const tag = tagOf(run)!;
  const record: OmmlRunRecord = { node: run, tokens: [] };
  const properties = elementsOf(run).filter(item => tagOf(item) === "m:rPr" || tagOf(item) === "w:rPr");

  /**
   * Reads the content parts of the run or of a revision inside it.
   * @param parts - Child elements.
   * @param holder - Property owner.
   */
  const read = (parts: readonly OmmlElement[], holder: OmmlTextHolder): void => {
    const word = (holder.inner?.properties ?? holder.properties).find(item => tagOf(item) === "w:rPr");
    const own = fontOf(run, word);
    const font = scope.name === true && own === "mathrm" ? "" : own;
    for (const part of parts) {
      const name = tagOf(part)!;
      if (name === "m:rPr" || name === "w:rPr") continue;
      if (name === "m:t" || name === "w:t") {
        const text = childrenOf(part).map(item => String((item as { "#text"?: unknown })["#text"] ?? "")).join("");
        for (const character of text) {
          const latex = isTextFont(font) ? textCharacter(character) : mathCharacter(character);
          // Alignment points and the number separator work in any font, but LaTeX reads them outside font commands.
          const separator = scope.alignment === true && !isTextFont(font) && (character === "&" || character === "#");
          record.tokens.push(latex === undefined
            ? { kind: "mark", latex: "", font: "", text: character, textTag: name, holder, path }
            : { kind: "character", latex: separator ? character : latex, font: separator ? "" : font, text: character, textTag: name, holder, path });
        }
      } else if ((name === "w:ins" || name === "w:moveTo") && holder.inner === undefined) {
        const own = elementsOf(part);
        read(own, { ...holder, inner: { node: part, properties: own.filter(item => tagOf(item) === "w:rPr") } });
      } else {
        record.tokens.push(isMark(name)
          ? { kind: "mark", latex: "", font: "", node: part, holder, path }
          : { kind: "structure", latex: objectLatex(part), font: "", node: part, holder, path });
      }
    }
  };
  read(elementsOf(run), { record, tag, properties });
  return record.tokens.length > 0 ? record.tokens : [{ kind: "mark", latex: "", font: "", node: run, path }];
}
