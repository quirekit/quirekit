import { toggle, child, properties, tagOf } from "./nodes";
import type { OmmlElement } from "../types";
import type { DecodeContext } from "./context";

/** `m:type` → fraction command. */
const fractionCommands: Readonly<Record<string, string>> = { skw: "sfrac", lin: "flatfrac" };

/**
 * Decodes a fraction; a bar-less fraction is `\atop`.
 * @param node - `m:f`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeFraction(node: OmmlElement, ctx: DecodeContext): string {
  const type = properties(node, "m:fPr").get("m:type") ?? "bar";
  const numerator = ctx.group(child(node, "m:num")), denominator = ctx.group(child(node, "m:den"));
  if (type === "noBar") return `{${numerator.slice(1, -1)}\\atop ${denominator.slice(1, -1)}}`;
  return `\\${fractionCommands[type] ?? "frac"}${numerator}${denominator}`;
}

/**
 * Writes an optional bracket argument; a closing bracket inside needs its own group.
 * @param latex - Argument source.
 * @returns `[…]`.
 */
export function bracketArgument(latex: string): string {
  return latex.includes("]") ? `[{${latex}}]` : `[${latex}]`;
}

/**
 * Decodes a radical.
 * @param node - `m:rad`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeRadical(node: OmmlElement, ctx: DecodeContext): string {
  const hidden = toggle(child(node, "m:radPr"), "m:degHide") === true;
  // A visible empty degree is the empty optional argument `\sqrt[]{…}`.
  return `\\sqrt${hidden ? "" : bracketArgument(ctx.slot(child(node, "m:deg")))}${ctx.group(child(node, "m:e"))}`;
}

/**
 * Decodes postfix scripts.
 * @param node - `m:sSub`, `m:sSup` or `m:sSubSup`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeScripts(node: OmmlElement, ctx: DecodeContext): string {
  const tag = tagOf(node)!;
  // A single character or command needs no braces as a script base.
  const content = ctx.slot(child(node, "m:e"));
  const base = /^(?:[A-Za-z0-9]|\\[A-Za-z]+ ?)$/u.test(content) ? content : `{${content}}`;
  const sub = tag === "m:sSup" ? "" : `_${ctx.group(child(node, "m:sub"))}`;
  const sup = tag === "m:sSub" ? "" : `^${ctx.group(child(node, "m:sup"))}`;
  return `${base}${sub}${sup}`;
}

/**
 * Decodes scripts placed before their base.
 * @param node - `m:sPre`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodePrescript(node: OmmlElement, ctx: DecodeContext): string {
  return `\\prescript${ctx.group(child(node, "m:sup"))}${ctx.group(child(node, "m:sub"))}${ctx.group(child(node, "m:e"))}`;
}

/** Strike properties → `\enclose` notations. */
const strikes = [
  ["m:strikeH", "horizontalstrike"], ["m:strikeV", "verticalstrike"], ["m:strikeBLTR", "updiagonalstrike"], ["m:strikeTLBR", "downdiagonalstrike"]
] as const;
/** Side properties → `\enclose` notations. */
const sides = [["m:hideTop", "top"], ["m:hideBot", "bottom"], ["m:hideLeft", "left"], ["m:hideRight", "right"]] as const;
/** Notation lists with their own command. */
const boxCommands: Readonly<Record<string, string>> = {
  box: "boxed", updiagonalstrike: "cancel", downdiagonalstrike: "bcancel", "updiagonalstrike downdiagonalstrike": "xcancel"
};

/**
 * Decodes a frame or strike-through.
 * @param node - `m:borderBox`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeBorderBox(node: OmmlElement, ctx: DecodeContext): string {
  const values = child(node, "m:borderBoxPr");
  const shown = sides.filter(([tag]) => toggle(values, tag) !== true).map(([, name]) => name);
  const notation = [...(shown.length === 4 ? ["box"] : shown), ...strikes.filter(([tag]) => toggle(values, tag) === true).map(([, name]) => name)].join(" ");
  const command = boxCommands[notation];
  return `${command === undefined ? `\\enclose{${notation}}` : `\\${command}`}${ctx.group(child(node, "m:e"))}`;
}

/**
 * Decodes a phantom; flag combinations without a command use the closest one.
 * @param node - `m:phant`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodePhantom(node: OmmlElement, ctx: DecodeContext): string {
  const values = child(node, "m:phantPr");
  const flag = (tag: string): boolean => toggle(values, tag) === true;
  const width = flag("m:zeroWid"), ascent = flag("m:zeroAsc"), descent = flag("m:zeroDesc");
  const base = ctx.group(child(node, "m:e"));
  if (toggle(values, "m:show") !== false) {
    const smashed = ascent && descent ? `\\smash${base}` : ascent ? `\\smash[t]${base}` : descent ? `\\smash[b]${base}` : undefined;
    return width ? `\\mathrlap${smashed === undefined ? base : `{${smashed}}`}` : smashed ?? base;
  }
  return `\\${width ? "vphantom" : ascent || descent ? "hphantom" : "phantom"}${base}`;
}
