import type { QuireDisplayCommand } from "@quirekit/renderer";
import type { QuireLayoutNode } from "../../../layout";
import type { QuireDisplayListStyles } from "../../types";
import { paragraphDecorationRect, paragraphShadingRect, visibleParagraphBorders } from "./geometry";
import { resolveQuireBorderBoxStrokes, resolveQuireDecorationGroupExtension } from "@quirekit/layout/block-flow";

/** @param node - Paragraph fragment. @param next - Next sibling. @returns The fragment reaching down to the next paragraph of its group. */
export function extendParagraphDecorationToGroup(node: QuireLayoutNode, next: QuireLayoutNode | undefined): QuireLayoutNode {
  const decoration = node.paragraphDecoration;
  const rect = decoration === undefined ? undefined : paragraphDecorationRect(node);
  const extension = rect === undefined ? 0 : resolveQuireDecorationGroupExtension(rect.y + rect.height, decoration,
    next?.paragraphDecoration === undefined ? undefined : paragraphDecorationRect(next).y, next?.paragraphDecoration);
  return extension === 0 ? node : { ...node, paragraphDecoration: { ...decoration!, blockEndExtension: extension } };
}

/** @param commands - Mutable display list. @param node - Paragraph fragment. */
export function appendParagraphShadingCommand(commands: QuireDisplayCommand[], node: QuireLayoutNode): void {
  const decoration = node.paragraphDecoration;
  if (decoration?.fillStyle === undefined) return;
  commands.push({ id: `${node.id}:paragraph-shading`, kind: "fill-rect", range: node.range,
    rect: paragraphShadingRect(paragraphDecorationRect(node), visibleParagraphBorders(decoration)),
    fillStyle: decoration.fillStyle });
}

/**
 * Compiles shared Canvas/SVG borders after text; vertical sides own overlapping corner colors.
 * @param commands - Mutable display list.
 * @param node - Paragraph fragment with physical decoration metadata.
 * @param styles - Automatic border-color source.
 */
export function appendParagraphBorderCommands(commands: QuireDisplayCommand[], node: QuireLayoutNode, styles: QuireDisplayListStyles): void {
  const decoration = node.paragraphDecoration;
  if (!decoration) return;
  for (const { side, ring, from, to, strokeStyle, lineWidth, ...dash } of resolveQuireBorderBoxStrokes(visibleParagraphBorders(decoration), paragraphDecorationRect(node))) {
    commands.push({ id: `${node.id}:paragraph-border:${side}${ring === undefined ? "" : `:${ring}`}`, kind: "line", range: node.range,
      from, to, strokeStyle: strokeStyle ?? styles.textFillStyle, lineWidth, ...dash });
  }
}
