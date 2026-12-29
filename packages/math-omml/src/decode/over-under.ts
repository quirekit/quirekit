import type { OmmlElement } from "../types";
import { visibleTokens } from "../tokens/tokenize";
import { mathCharacter } from "../tokens/characters";
import { bracketArgument } from "./basic";
import type { DecodeContext } from "./context";
import { child, properties, tagOf } from "./nodes";
import { accentCommands, annotatedGroups, extensibleArrows, overGroups, underGroups } from "./tables";

/** How a group character reads in LaTeX. */
interface GroupReading {
  /** Accent or arrow command, when there is one. */
  readonly command?: string;
  /** Whether the character sits on the baseline and its base is the label. */
  readonly label: boolean;
  /** Whether the character is above the base. */
  readonly above: boolean;
  /** LaTeX of the character. */
  readonly character: string;
}

/**
 * Reads the character, side and baseline of a group character, with Word's defaults.
 * @param node - `m:groupChr`.
 * @returns Reading of the structure.
 */
function groupReading(node: OmmlElement): GroupReading {
  const values = properties(node, "m:groupChrPr");
  const character = values.get("m:chr") ?? "⏟";
  const above = values.get("m:pos") === "top";
  // The character is on the baseline when the aligned edge is its own side.
  const label = (values.get("m:vertJc") ?? "top") === (above ? "top" : "bot");
  const command = label ? extensibleArrows[character] : (above ? overGroups : underGroups)[character];
  const [first] = character;
  return { ...(command === undefined ? {} : { command }), label, above, character: first === undefined ? "" : mathCharacter(first) ?? "" };
}

/**
 * Writes an accent whose arrow is short over one item and long over several.
 * @param command - Accent command.
 * @param node - Structure with an `m:e`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
function accented(command: string, node: OmmlElement, ctx: DecodeContext): string {
  const slot = child(node, "m:e");
  const arrow = command === "vec" || command === "overrightarrow";
  const name = arrow ? visibleTokens(ctx.tokens(slot)).length > 1 ? "overrightarrow" : "vec" : command;
  return `\\${name}${ctx.group(slot)}`;
}

/**
 * Decodes a group character without annotation.
 * @param node - `m:groupChr`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeGroupCharacter(node: OmmlElement, ctx: DecodeContext): string {
  const { command, label, above, character } = groupReading(node);
  const base = ctx.group(child(node, "m:e"));
  if (label) {
    if (command === undefined) return `\\${above ? "underset" : "overset"}${base}{${character}}`;
    return above ? `\\${command}${bracketArgument(base.slice(1, -1))}{}` : `\\${command}${base}`;
  }
  if (command !== undefined) return accented(command, node, ctx);
  return `\\${above ? "overset" : "underset"}{${character}}${base}`;
}

/**
 * Decodes over/under limits, recognizing annotated braces and labelled arrows.
 * @param node - `m:limLow` or `m:limUpp`.
 * @param tag - Its tag.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeLimit(node: OmmlElement, tag: string, ctx: DecodeContext): string {
  const lower = tag === "m:limLow";
  const slot = child(node, "m:e");
  const limit = ctx.group(child(node, "m:lim"));
  const base = visibleTokens(ctx.tokens(slot));
  const inner = base.length === 1 && base[0]!.node !== undefined && tagOf(base[0]!.node) === "m:groupChr" ? base[0]!.node : undefined;
  if (inner !== undefined) {
    const { command, label, above } = groupReading(inner);
    const content = ctx.group(child(inner, "m:e"));
    if (command !== undefined && label && above !== lower) {
      return above ? `\\${command}${bracketArgument(content.slice(1, -1))}${limit}` : `\\${command}${bracketArgument(limit.slice(1, -1))}${content}`;
    }
    if (command !== undefined && annotatedGroups.has(command) && above === !lower) return `\\${command}${content}${lower ? "_" : "^"}${limit}`;
  }
  return `\\${lower ? "underset" : "overset"}${limit}${ctx.group(slot)}`;
}

/**
 * Decodes an accent; a character without a command is set above its base.
 * @param node - `m:acc`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeAccent(node: OmmlElement, ctx: DecodeContext): string {
  const character = properties(node, "m:accPr").get("m:chr") ?? "\u0302";
  const command = accentCommands[character];
  if (command !== undefined) return accented(command, node, ctx);
  return `\\overset{${[...character].slice(0, 1).map(item => mathCharacter(item) ?? "").join("")}}${ctx.group(child(node, "m:e"))}`;
}

/**
 * Decodes an over- or underline.
 * @param node - `m:bar`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeBar(node: OmmlElement, ctx: DecodeContext): string {
  return `\\${properties(node, "m:barPr").get("m:pos") === "top" ? "overline" : "underline"}${ctx.group(child(node, "m:e"))}`;
}
