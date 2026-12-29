import type { OmmlElement, OmmlNode } from "../types";
import { joinTokens, visibleTokens } from "../tokens/tokenize";
import type { DecodeContext } from "./context";
import { child, properties, tagOf, toggle } from "./nodes";
import { functionNames, limitOperators, naryCommands, sideOperators } from "./tables";

/**
 * Decodes a large operator; limits that differ from the command default become `\limits`/`\nolimits`.
 * @param node - `m:nary`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeNary(node: OmmlElement, ctx: DecodeContext): string {
  const values = properties(node, "m:naryPr"), flags = child(node, "m:naryPr");
  const character = values.get("m:chr") ?? "∫";
  const command = naryCommands[character];
  const side = command !== undefined && sideOperators.has(command);
  const location = values.get("m:limLoc");
  const placement = location === undefined || location === (side ? "subSup" : "undOvr") ? "" : location === "subSup" ? "\\nolimits" : "\\limits";
  const lower = toggle(flags, "m:subHide") === true ? "" : `_${ctx.group(child(node, "m:sub"))}`;
  const upper = toggle(flags, "m:supHide") === true ? "" : `^${ctx.group(child(node, "m:sup"))}`;
  const name = command === undefined ? `\\mathop{${character === "" ? "" : ctx.slot({ "m:e": [{ "m:r": [{ "m:t": [{ "#text": character }] }] }] })}}` : `\\${command}`;
  return `${name}${placement}${lower}${upper}${ctx.group(child(node, "m:e"))}`;
}

/** A function name with the scripts and limits peeled off it. */
interface FunctionHead {
  /** Slot that holds the bare name. */
  readonly slot: OmmlNode | undefined;
  /** Scripts or limits in LaTeX. */
  readonly suffix: string;
  /** Where they sit, absent when there are none. */
  readonly placement?: "side" | "stacked";
}

/**
 * Peels limits, or one level of scripts, off a function name.
 * @param slot - `m:fName`.
 * @param ctx - Slot decoders.
 * @returns Bare name and its scripts.
 */
function functionHead(slot: OmmlNode | undefined, ctx: DecodeContext): FunctionHead {
  const only = (content: OmmlNode | undefined): OmmlElement | undefined => {
    const tokens = visibleTokens(ctx.tokens(content, { name: true }));
    return tokens.length === 1 ? tokens[0]!.node : undefined;
  };
  const head = only(slot);
  const tag = head === undefined ? undefined : tagOf(head);
  if (tag === "m:sSub" || tag === "m:sSup" || tag === "m:sSubSup") {
    const sub = tag === "m:sSup" ? "" : `_${ctx.group(child(head!, "m:sub"))}`, sup = tag === "m:sSub" ? "" : `^${ctx.group(child(head!, "m:sup"))}`;
    return { slot: child(head!, "m:e"), suffix: `${sub}${sup}`, placement: "side" };
  }
  if (tag !== "m:limLow" && tag !== "m:limUpp") return { slot, suffix: "" };
  const inner = only(child(head!, "m:e"));
  const other = tag === "m:limLow" ? "m:limUpp" : "m:limLow";
  const nested = inner !== undefined && tagOf(inner) === other ? inner : undefined;
  const lower = tag === "m:limLow" ? head! : nested, upper = tag === "m:limUpp" ? head! : nested;
  return {
    slot: child(nested ?? head!, "m:e"),
    suffix: `${lower === undefined ? "" : `_${ctx.group(child(lower, "m:lim"))}`}${upper === undefined ? "" : `^${ctx.group(child(upper, "m:lim"))}`}`,
    placement: "stacked"
  };
}

/**
 * Decodes a function application, including limits and scripts on its name.
 * @param node - `m:func`.
 * @param ctx - Slot decoders.
 * @returns LaTeX source.
 */
export function decodeFunction(node: OmmlElement, ctx: DecodeContext): string {
  const { slot, suffix, placement } = functionHead(child(node, "m:fName"), ctx);
  const tokens = visibleTokens(ctx.tokens(slot, { name: true }));
  const name = joinTokens(tokens);
  const argument = ctx.group(child(node, "m:e"));
  if (tokens.some(token => token.kind === "structure")) return `\\mathop{${name}}${placement === "side" ? "\\nolimits" : ""}${suffix}${argument}`;
  const limit = limitOperators.get(name);
  if (limit !== undefined) return `\\${limit}${placement === "side" ? "\\nolimits" : ""}${suffix}${argument}`;
  if (placement === "stacked") return `\\operatorname*{${name}}${suffix}${argument}`;
  return `${functionNames.has(name) ? `\\${name}` : `\\operatorname{${name}}`}${suffix}${argument}`;
}
