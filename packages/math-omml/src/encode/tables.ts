import type { MathAccentName, MathOperatorName, MathStyleName } from "@quirekit/math";
import type { OmmlRunStyle } from "../types";

/** `m:nary` characters; the integral is Word's default and stays implicit. */
export const naryCharacters: Partial<Record<MathOperatorName, string>> = {
  int: "", iint: "∬", iiint: "∭", iiiint: "⨌", oint: "∮", oiint: "∯", oiiint: "∰", sum: "∑", prod: "∏", coprod: "∐",
  bigcup: "⋃", bigcap: "⋂", bigvee: "⋁", bigwedge: "⋀", bigoplus: "⨁", bigotimes: "⨂", bigodot: "⨀", biguplus: "⨄", bigsqcup: "⨆",
  bigsqcap: "⨅", bigtimes: "⨉", fint: "⨍", sqint: "⨖", intclockwise: "∱", varointclockwise: "∲", ointctrclockwise: "∳"
};

/** Upright names of limit-like operators, written by Word as `func` names. */
export const limitOperatorNames: Partial<Record<MathOperatorName, string>> = {
  lim: "lim", limsup: "lim sup", liminf: "lim inf", max: "max", min: "min", sup: "sup", inf: "inf", det: "det", gcd: "gcd", Pr: "Pr"
};

/** `m:acc` characters written by Word's LaTeX input; `undefined` keeps Word's default accent. */
export const accentCharacters: Partial<Record<MathAccentName, string | undefined>> = {
  hat: "ˆ", widehat: undefined, tilde: "˜", widetilde: "̃", bar: "̅", vec: "⃗", dot: "̇",
  ddot: "̈", dddot: "⃛", ddddot: "\u20DC", check: "̌", acute: "́", grave: "̀", breve: "̆", mathring: "̊",
  overrightarrow: "⃗", overleftarrow: "⃖", overleftrightarrow: "⃡"
};

/** Characters drawn as `m:groupChr`, with the side they sit on. */
export const groupCharacters: Partial<Record<MathAccentName, readonly [string, "top" | "bot"]>> = {
  overbrace: ["⏞", "top"], overbracket: ["⎴", "top"], overparen: ["⏜", "top"],
  underbrace: ["⏟", "bot"], underbracket: ["⎵", "bot"], underparen: ["⏝", "bot"],
  underrightarrow: ["→", "bot"], underleftarrow: ["←", "bot"], underleftrightarrow: ["↔", "bot"]
};

/** Arrows that stretch to the label above them. */
export const extensibleArrowCharacters: Partial<Record<MathAccentName, string>> = {
  xrightarrow: "→", xleftarrow: "←", xleftrightarrow: "↔", xRightarrow: "⇒", xLeftarrow: "⇐", xLeftrightarrow: "⇔",
  xrightleftharpoons: "⇌", xmapsto: "↦"
};

/** Run properties applied by font commands. */
export const styleRunProperties: Partial<Record<MathStyleName, OmmlRunStyle>> = {
  mathrm: { sty: "p" }, mathbf: { sty: "b" }, mathit: { sty: "i" }, boldsymbol: { sty: "bi" },
  mathsf: { scr: "sans-serif", sty: "p" }, mathtt: { scr: "monospace", sty: "p" }, mathbb: { scr: "double-struck", sty: "p" },
  mathcal: { scr: "script", sty: "p" }, mathscr: { scr: "script", sty: "p" }, mathfrak: { scr: "fraktur", sty: "p" },
  mathsfit: { scr: "sans-serif", sty: "i" }, mathbfsf: { scr: "sans-serif", sty: "b" }, mathbfsfit: { scr: "sans-serif", sty: "bi" },
  mathbfcal: { scr: "script", sty: "b" }, mathbfscr: { scr: "script", sty: "b" }, mathbffrak: { scr: "fraktur", sty: "b" }
};

/** Matrix environments wrapped by a delimiter, with their begin and end characters (`(` `)` are Word's default). */
export const matrixFences: Readonly<Record<string, readonly [string, string]>> = {
  pmatrix: ["(", ")"], bmatrix: ["[", "]"], Bmatrix: ["{", "}"], vmatrix: ["|", "|"], Vmatrix: ["‖", "‖"], cases: ["{", ""]
};

/**
 * Maps a TeX space width to the Unicode space Word's LaTeX input writes.
 * @param width - Width in em.
 * @returns Space characters, or undefined for negative space.
 */
export function spaceCharacters(width: number): string | undefined {
  if (width < 0) return undefined;
  if (width >= 1) return " ".repeat(Math.round(width));
  if (Math.abs(width - 1 / 6) < 1e-6) return " ";
  if (Math.abs(width - 2 / 9) < 1e-6) return " ";
  if (Math.abs(width - 5 / 18) < 1e-6) return " ";
  if (Math.abs(width - 0.5) < 1e-6) return "\u2002";
  return " ";
}
