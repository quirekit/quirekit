import { child, childrenOf, tagOf, toggle, valueOf } from "../decode/nodes";
import { slotTokens } from "../decode/decode";
import { withWrapperContent, wrapperContent } from "../tokens/classify";
import { objectPlaceholder } from "../tokens/object";
import { isTextFont } from "../tokens/run";
import type { DecodeScope, OmmlToken } from "../tokens/types";
import type { OmmlElement, OmmlNode } from "../types";
import { isProperties, slotScope } from "../merge/slots";
import { withChildren } from "../xml/build";
import { uniformBackground, visibleFormat, type VisibleFormat } from "./format";
import { tableSpacing } from "./spacing";

/** Formatting that surrounding markup already applies. */
export interface FormatContext {
  /** Color of the surroundings; undefined for the automatic color. */
  readonly color: string | undefined;
  /** Background that is already painted behind the content. */
  readonly background?: string | undefined;
  /** Size in half-points that needs no scaling. */
  readonly size: number;
  /** Whether the content stands on the line of the formula itself. */
  readonly top?: boolean | undefined;
}

/** Draws the parts that LaTeX cannot describe. */
export interface FormatPainter {
  /** Draws characters with visible formatting and returns the identity of their stand-in. */
  readonly text: (tokens: readonly OmmlToken[], format: VisibleFormat, scope: DecodeScope) => string;
  /** Draws a structure that was deleted, whose own strokes are colored, whose brackets do not grow or whose rows and columns are spaced. */
  readonly structure: (node: OmmlElement, color: string | undefined, struck: string | undefined) => string;
  /** Ends the line through deleted content, so what follows starts another. */
  readonly breakLine: () => void;
  /** Draws neighbouring content on one continuous background. */
  readonly highlight: (nodes: readonly OmmlNode[], background: string, scope: DecodeScope, top: boolean) => string;
}

/** Structures that draw strokes or symbols of their own, colored by their control characters. */
const inked = new Set(["m:f", "m:rad", "m:nary", "m:d", "m:acc", "m:bar", "m:groupChr", "m:borderBox"]);

/**
 * Creates the stand-in of drawn content.
 * @param id - Identity from the painter.
 * @returns Placeholder element.
 */
function standIn(id: string): OmmlElement {
  return { [objectPlaceholder]: [], ":@": { "@_id": id } } as OmmlElement;
}

/**
 * Reads the visible formatting of a character.
 * @param token - Character token.
 * @returns Formatting of its run or of the revision inside the run.
 */
function formatOfToken(token: OmmlToken): VisibleFormat {
  const { holder } = token;
  return visibleFormat((holder?.inner?.properties ?? holder?.properties ?? []).find(item => tagOf(item) === "w:rPr"));
}

/**
 * Reads the formatting of a structure itself, apart from its content.
 * @param node - Structure element.
 * @returns Formatting of its control characters.
 */
function controlFormat(node: OmmlElement): VisibleFormat {
  const container = childrenOf(node).find((item): item is OmmlElement => tagOf(item) !== undefined && isProperties(item as OmmlElement));
  return visibleFormat(child(child(container, "m:ctrlPr"), "w:rPr"));
}

/**
 * Reads the color of the strokes a structure draws.
 * @param node - Structure element.
 * @returns CSS color, or undefined for the automatic color.
 */
export function inkColor(node: OmmlElement): string | undefined {
  return inked.has(tagOf(node)!) ? controlFormat(node).color : undefined;
}

/**
 * Reads the color of the line through a deleted structure, which those without strokes of their own have too.
 * @param node - Structure element.
 * @returns CSS color, or undefined when the structure was not deleted.
 */
export function deletionColor(node: OmmlElement): string | undefined {
  return controlFormat(node).struck;
}

/**
 * Replaces one run by its plain parts and stand-ins for formatted characters.
 * @param run - `m:r` or `w:r`.
 * @param scope - How its text is read.
 * @param context - Surrounding formatting.
 * @param painter - Draws formatted characters.
 * @returns The run itself when nothing in it needs drawing.
 */
function prepareRun(run: OmmlElement, scope: DecodeScope, context: FormatContext, painter: FormatPainter): readonly OmmlNode[] {
  const tokens = slotTokens({ "m:e": [run] } as OmmlElement, scope).filter(token => token.kind !== "mark");
  const formats = tokens.map((token) => {
    const format = formatOfToken(token);
    const separator = scope.alignment === true && token.font === "" && (token.latex === "&" || token.latex === "#");
    const plain = token.kind !== "character" || separator || (format.color === context.color && format.background === context.background
      && (format.size ?? context.size) === context.size && !format.strike && format.struck === undefined);
    return plain ? undefined : format;
  });
  if (formats.every(format => format === undefined)) {
    // Bookmarks and other marks without text do not interrupt a line.
    if (tokens.length > 0) painter.breakLine();
    return [run];
  }
  const out: OmmlNode[] = [];
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!, format = formats[index];
    if (format === undefined) {
      painter.breakLine();
      const holder = token.holder!;
      out.push({ [holder.tag]: [...holder.properties, token.node ?? { [token.textTag ?? "m:t"]: [{ "#text": token.text ?? "" }] }] } as OmmlElement);
      continue;
    }
    // Lines and shading run through the whole stretch; otherwise every character stays a unit of its own.
    const joined = format.background !== context.background || format.strike || isTextFont(token.font);
    let end = index + 1;
    while (joined && end < tokens.length && tokens[end]!.font === token.font && JSON.stringify(formats[end]) === JSON.stringify(format)) end++;
    out.push(standIn(painter.text(tokens.slice(index, end), format, scope)));
    index = end - 1;
  }
  return out;
}

/**
 * Joins neighbours that share a background, because Word paints it without gaps between them.
 * @param nodes - Children of a slot.
 * @param scope - How their text is read.
 * @param context - Surrounding formatting.
 * @param painter - Draws the joined parts.
 * @returns Nodes in which every joined stretch is one stand-in.
 */
function groupBackgrounds(nodes: readonly OmmlNode[], scope: DecodeScope, context: FormatContext, painter: FormatPainter): readonly OmmlNode[] {
  // Rows of an equation array hold their column marks as text, which must stay outside of any drawn part.
  if (scope.alignment === true) return nodes;
  const colors = nodes.map(node => /^(?:m:oMath|.*Pr)$/u.test(tagOf(node) ?? "") ? undefined : uniformBackground(node));
  const out: OmmlNode[] = [];
  for (let index = 0; index < nodes.length; index++) {
    const color = colors[index];
    if (typeof color !== "string" || color === context.background) { out.push(nodes[index]!); continue; }
    // Bookmarks and proofing marks have no width and do not interrupt the stretch.
    let end = index;
    for (let next = index + 1; next < nodes.length && (colors[next] === color || colors[next] === undefined); next++) if (colors[next] === color) end = next;
    out.push(standIn(painter.highlight(nodes.slice(index, end + 1), color, scope, context.top === true)));
    index = end;
  }
  return out;
}

/**
 * Replaces everything LaTeX cannot describe by stand-ins.
 * @param nodes - Children of a slot.
 * @param scope - How their text is read.
 * @param context - Surrounding formatting.
 * @param painter - Draws the replaced parts.
 * @returns Nodes that decode to LaTeX with stand-ins.
 */
export function prepareNodes(nodes: readonly OmmlNode[], scope: DecodeScope, context: FormatContext, painter: FormatPainter): readonly OmmlNode[] {
  return groupBackgrounds(nodes, scope, context, painter).flatMap((item): readonly OmmlNode[] => {
    const tag = tagOf(item);
    if (tag === undefined || isProperties(item as OmmlElement)) return [item];
    const node = item as OmmlElement;
    if (tag === "m:r" || tag === "w:r") return prepareRun(node, scope, context, painter);
    const content = wrapperContent(node);
    if (content !== undefined) return [withWrapperContent(node, prepareNodes(content, scope, context, painter))];
    if (!tag.startsWith("m:")) return [node];
    const color = inkColor(node), struck = deletionColor(node);
    if (struck === undefined) painter.breakLine();
    const isDrawn = struck !== undefined || inked.has(tag) && color !== context.color || fixedBrackets(node) || tableSpacing(node, context.size / 2) !== undefined;
    const prepared = isDrawn ? standIn(painter.structure(node, color, struck)) : prepareStructure(node, context, painter);
    if (struck === undefined) painter.breakLine();
    return [prepared];
  });
}

/**
 * Prepares every slot of a structure.
 * @param node - Structure element or matrix row.
 * @param context - Surrounding formatting.
 * @param painter - Draws the replaced parts.
 * @returns Structure with prepared slots.
 */
export function prepareStructure(node: OmmlElement, context: FormatContext, painter: FormatPainter): OmmlElement {
  const tag = tagOf(node)!;
  return withChildren(node, childrenOf(node).map((item) => {
    const name = tagOf(item);
    if (name === undefined || isProperties(item as OmmlElement)) return item;
    if (name === "m:mr") return prepareStructure(item as OmmlElement, context, painter);
    painter.breakLine();
    return withChildren(item as OmmlElement, prepareNodes(childrenOf(item), slotScope(tag, name), context.top === true ? { ...context, top: false } : context, painter));
  }));
}

/**
 * Reports whether a delimiter keeps its natural size around tall content.
 * @param node - Structure element.
 * @returns Whether its brackets are visible and do not grow.
 */
export function fixedBrackets(node: OmmlElement): boolean {
  const properties = child(node, "m:dPr");
  return tagOf(node) === "m:d" && toggle(properties, "m:grow") === false
    && ["m:begChr", "m:endChr"].some(name => valueOf(child(properties, name)) !== "");
}
