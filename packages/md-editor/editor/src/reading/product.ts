import type { SyntaxNode } from "@lezer/common";
import { readCodeBody, type ReadingContext } from "@quirekit/incremark-core";
import { parseMindMapEmbed } from "@quirekit/mind-map";
import { parseFlowchartEmbed } from "@quirekit/flowchart";
import { parseWhiteboard, whiteboardPreviewSize } from "@quirekit/whiteboard";
import { dataViewPreview, parseDataView } from "@quirekit/data-view";
import { highlightContainerName, parseHighlightAttributes } from "../highlight/attributes";
import type { DiagramFigurePreview } from "./types";

/** @param h - Native host element constructor. Children are already validated, never HTML strings.
 * @returns A product reader shared by both frameworks over the accepted Markdown syntax tree.
 */
export function createMdProductReader<Output>(h: (tag:string, properties:Record<string,unknown>, ...children:(Output|string)[])=>Output) {
  /**
   * Mirrors the editor's preview frame so reading and editing show the same block; the title stays accessible-only, like the editor.
   * @param marker - Data attribute identifying the diagram kind.
   * @param title - Diagram title used as alt text and label.
   * @param preview - Saved raster, or null when the diagram has none.
   * @param maxWidth - Frame width limit in pixels, matching the editor's preview sizing.
   * @returns Inert framed figure.
   */
  function diagramFigure(marker: string, title: string, preview: DiagramFigurePreview | null | undefined, maxWidth?: number): Output {
    return h("figure", { [marker]: "true", "aria-label": title, style: {
      margin: "16px 0", width: "100%", maxWidth: maxWidth === undefined ? undefined : `${maxWidth}px`,
      border: "1px solid var(--qk-color-border-subtle,#e2e8f0)", borderRadius: "8px", overflow: "hidden", background: "white",
    } }, ...preview ? [h("img", {
      src: preview.url ?? preview.dataUrl, alt: title, width: preview.width, height: preview.height,
      style: { display: "block", maxWidth: "100%", maxHeight: "460px", width: "auto", height: "auto", objectFit: "contain", margin: "auto" },
    })] : []);
  }

  /** @param source - Confirmed fence body. @returns Inert saved preview, or undefined so invalid source stays readable. */
  function renderMindMapPreview(source: string): Output | undefined {
    try {
      const board = parseMindMapEmbed(source);
      return diagramFigure("data-qk-mind-map", board.title, board.preview);
    } catch { return undefined; }
  }

  /** @param source - Confirmed fence body. @returns Inert saved preview, or undefined so invalid source stays readable. */
  function renderWhiteboardPreview(source: string): Output | undefined {
    try {
      const board = parseWhiteboard(source);
      return diagramFigure("data-qk-whiteboard", board.title, board.preview, whiteboardPreviewSize(board.preview).width);
    } catch { return undefined; }
  }

  /** @param source - Confirmed fence body. @returns Inert saved preview, or undefined so invalid source stays readable. */
  function renderFlowchartPreview(source: string): Output | undefined {
    try {
      const board = parseFlowchartEmbed(source);
      return diagramFigure("data-qk-flowchart", board.title, board.preview);
    } catch { return undefined; }
  }

  /** @param source - Complete fenced JSON. @returns Portable data or the original code fallback. */
  function renderDataViewPreview(source:string):Output|undefined {
    try {
      const preview = dataViewPreview(parseDataView(source));
      const rows = preview.rows.map((row, index) => h("tr", {}, ...row.map(text => h(index === 0 ? "th" : "td", {}, text))));
      return h("figure", {"data-qk-data-view":"true"}, h("figcaption",{},preview.title),
        h("table",{},h("tbody",{},...rows)),h("small",{},preview.notice));
    } catch { return undefined; }
  }

  /** @param context - Accepted immutable reading inputs. @param node - Candidate container.
   * @returns The same highlighted text and emoji as the editor, or the shared container fallback. */
  function renderHighlight(context:ReadingContext<Output>, node:SyntaxNode):Output|undefined {
    const name = node.getChild("ContainerName"), title = node.getChild("ContainerTitle");
    if (!name || node.getChildren("ContainerMark").length !== 2 || context.state.sliceDoc(name.from, name.to) !== highlightContainerName) return undefined;
    const { emoji, color, text } = parseHighlightAttributes(title ? context.state.sliceDoc(title.from, title.to) : "");
    const children: Output[] = [];
    for (let child = node.firstChild; child; child = child.nextSibling) {
      if (!["ContainerMark","ContainerName","ContainerTitle"].includes(child.name)) children.push(context.render(child));
    }
    return h("section", {class:"qk-prose-container", "data-container":"highlight", "data-qk-prose-highlight":color, "data-qk-prose-highlight-text":text},
      h("div",{class:"qk-prose-container__header"},h("span",{class:"qk-prose-highlight-icon","aria-hidden":"true"},emoji)),
      h("div",{class:"qk-prose-container__body"},...children));
  }

  /** @param context - Accepted immutable reading inputs. @param node - Candidate source node.
   * @returns Highlight containers and saved product previews after a complete root fence; ordinary Markdown stays public-package owned. */
  function renderProductNode(context: ReadingContext<Output>, node: SyntaxNode): Output | undefined {
    if (node.name === "CustomContainer") return renderHighlight(context, node);
    if (node.name !== "FencedCode" || node.parent?.name !== "Document" || node.getChildren("CodeMark").length !== 2) return undefined;
    const info = node.getChild("CodeInfo"), language = info ? context.state.sliceDoc(info.from, info.to).trim() : "";
    if (language === "quirekit-data-view") return renderDataViewPreview(readCodeBody(context.state, node));
    if (language === "quirekit-mind-map") return renderMindMapPreview(readCodeBody(context.state, node));
    if (language === "quirekit-flowchart") return renderFlowchartPreview(readCodeBody(context.state, node));
    if (language === "quirekit-whiteboard") return renderWhiteboardPreview(readCodeBody(context.state, node));
    return undefined;
  }

  /** @returns The adapter depends only on the candidate and its immediate parent. */
  function renderNodeKey(): null { return null; }
  return { renderNode: renderProductNode, renderNodeKey, renderFlowchartPreview, renderMindMapPreview, renderWhiteboardPreview };
}
