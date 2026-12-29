import type { MathExpression, MathStyled } from "@quirekit/math";
import type { OmmlElement, OmmlNode } from "../types";
import { element, properties, property, run } from "../xml/build";
import type { EncodeContext } from "./context";
import { encodeOperatorName } from "./named";
import { slot } from "./structures";
import { styleRunProperties } from "./tables";

/** Phantom flag that hides the content. */
const hidden = property("m:show", "0");

/** Frame sides in schema order, with the notation that draws them. */
const sides = [["m:hideTop", "top"], ["m:hideBot", "bottom"], ["m:hideLeft", "left"], ["m:hideRight", "right"]] as const;
/** Strikes in schema order, with the notation that draws them. */
const strikes = [["m:strikeH", "horizontalstrike"], ["m:strikeV", "verticalstrike"], ["m:strikeBLTR", "updiagonalstrike"], ["m:strikeTLBR", "downdiagonalstrike"]] as const;

/**
 * Builds a frame from its notations.
 * @param styled - Framing command.
 * @param notation - Space-separated `\enclose` notations.
 * @param context - Encoding context.
 * @returns `m:borderBox`.
 */
function borderBox(styled: MathStyled, notation: string, context: EncodeContext): OmmlElement {
  const drawn = new Set(notation.split(" "));
  return element("m:borderBox", [
    properties("m:borderBoxPr",
      ...sides.filter(([, name]) => !drawn.has("box") && !drawn.has(name)).map(([tag]) => property(tag, "1")),
      ...strikes.filter(([, name]) => drawn.has(name)).map(([tag]) => property(tag, "1"))),
    slot("m:e", styled.content, context)
  ]);
}

/**
 * Encodes font, box, phantom and operator-name commands.
 * @param styled - Styled argument.
 * @param operand - Implicit argument of `\operatorname`.
 * @param context - Encoding context.
 * @returns OMML nodes.
 */
export function encodeStyled(styled: MathStyled, operand: MathExpression | undefined, context: EncodeContext): OmmlNode[] {
  const font = styleRunProperties[styled.name];
  if (font !== undefined) return context.encodeSequence(styled.content, { ...context, style: { ...context.style, ...font } });
  const inner = { ...context, row: false };
  switch (styled.name) {
    case "operatorname":
    case "operatorname*": return [encodeOperatorName(styled, undefined, operand, inner)];
    case "boxed": return [borderBox(styled, "box", inner)];
    case "cancel": return [borderBox(styled, "updiagonalstrike", inner)];
    case "bcancel": return [borderBox(styled, "downdiagonalstrike", inner)];
    case "xcancel": return [borderBox(styled, "updiagonalstrike downdiagonalstrike", inner)];
    case "enclose": return [borderBox(styled, styled.option ?? "box", inner)];
    case "smash": return [phantom(styled, inner,
      ...(styled.option === "b" ? [] : [property("m:zeroAsc", "1")]), ...(styled.option === "t" ? [] : [property("m:zeroDesc", "1")]))];
    case "mathrlap": return [phantom(styled, inner, property("m:zeroWid", "1"))];
    case "phantom": return [phantom(styled, inner, hidden)];
    case "hphantom": return [phantom(styled, inner, hidden, property("m:zeroAsc", "1"), property("m:zeroDesc", "1"))];
    case "vphantom": return [phantom(styled, inner, hidden, property("m:zeroWid", "1"))];
    case "pmod": return [run("(", inner.style), run("mod", { sty: "p" }), run(" ", inner.style), ...inner.encodeSequence(styled.content, inner), run(")", inner.style)];
    case "mod": return [run("mod", { sty: "p" }), run(" ", inner.style), ...inner.encodeSequence(styled.content, inner)];
    default: return inner.encodeSequence(styled.content, inner);
  }
}

/**
 * Builds a phantom.
 * @param styled - Phantom command.
 * @param context - Encoding context.
 * @param flags - Visibility and collapsed dimensions.
 * @returns `m:phant`.
 */
function phantom(styled: MathStyled, context: EncodeContext, ...flags: OmmlElement[]): OmmlElement {
  return element("m:phant", [properties("m:phantPr", ...flags), slot("m:e", styled.content, context)]);
}
