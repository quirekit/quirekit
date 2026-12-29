import type { SimpleNode } from "../types";
import { isolateVendorMeasuring, measureRoot } from "./surface";
import { wrapSimpleText } from "./wrap";

/** Line box of plain topic text relative to its font size, fixed by the pinned renderer. */
const LINE_HEIGHT = 1.2;
/** Keeps an empty line from collapsing to zero width. */
const EMPTY_LINE = "\ufeff";
const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

/** Vendor SVG text used for one topic line. */
interface TextElement {
  /** Native text element. */ readonly node: SVGTextElement;
  /** @param name - Class to add. */ addClass(name: string): void;
  /** @param name - Attribute. @returns Numeric position. */ attr(name: "x" | "y"): number;
  /** @param name - Attribute. @param value - Value. */ attr(name: string, value: string | number): void;
  /** @param value - Vertical position. */ y(value: number): void;
}

/** Vendor bounding box. */
interface Bounds {
  /** Left. */ x: number; /** Top. */ y: number; /** Right. */ x2: number; /** Bottom. */ y2: number;
  /** Horizontal center. */ cx: number; /** Vertical center. */ cy: number;
  /** Width. */ width: number; /** Height. */ height: number;
}

/** Vendor SVG group holding the lines of one topic. */
interface TextGroup {
  /** Native group. */ readonly node: SVGGElement;
  /** @param value - Line content. @returns Appended text element. */ text(value: string): TextElement;
  /** @param name - Attribute. @param value - Value. */ attr(name: string, value: string | number | boolean): void;
  /** @returns Lines in order. */ children(): { /** @param use - Receives each line. */ forEach(use: (line: TextElement) => void): void };
  /** @param dx - Horizontal delta. @param dy - Vertical delta. @returns The same group. */ dmove(dx: number, dy: number): TextGroup;
  /** @returns Content bounds, measured even while detached. */ bbox(): Bounds;
}

/** Result consumed by the vendor's node layout. */
interface TextData { /** Lines. */ node: TextGroup; /** Rounded width. */ width: number; /** Rounded height. */ height: number }

/** Vendor node members read by its plain text layout. */
interface TextNode {
  /** Text built by the first pass. */ _textData?: TextData | null;
  /** Raw topic record. */ nodeData: { /** Vendor fields. */ data: Record<string, unknown> };
  /** Owning instance. */ mindMap: { /** Layout options. */ opt: { /** Wrap width. */ textAutoWrapWidth: number; /** Sample for an empty topic's height. */ emptyTextMeasureHeightText: string } };
  /** Resolved style. */ style: { /** @param element - Text receiving font and color. */ text(element: TextElement): void };
  /** @param key - Vendor field. @returns Field value. */ getData(key: string): unknown;
  /** @param key - Style name. @param root - Whether to read the root theme. @returns Resolved value. */ getStyle(key: string, root: boolean): unknown;
  /** @param text - Text being edited; defaults to the stored one. @returns Laid-out text. */ createTextNode(text?: string): TextData;
}

const installed = new WeakSet<object>();

/**
 * Replaces the vendor's plain text wrapping, which rebuilt and measured a detached SVG for every character.
 * Each measurement forces a browser layout, so a map of fifty long topics spent about a second on them.
 * Node methods live on one shared prototype that is only reachable from a created node, hence the lazy install.
 * @param node - Any created vendor node.
 */
export function installSimpleTextLayout(node: SimpleNode): void {
  isolateVendorMeasuring();
  const prototype = Object.getPrototypeOf(node) as TextNode, sample = (node as unknown as TextNode)._textData?.node;
  if (!sample || installed.has(prototype)) return;
  const Group = sample.constructor as new () => TextGroup, original = prototype.createTextNode;
  if (typeof original !== "function" || typeof sample.text !== "function") throw new Error("Unsupported SimpleMindMap text layout");
  installed.add(prototype);
  prototype.createTextNode = function createTextNode(this: TextNode, text?: string): TextData {
    if (this.getData("richText")) return original.call(this, text);
    delete this.nodeData.data.needUpdate; delete this.nodeData.data.resetRichText;
    return layoutText(this, String(text ?? this.getData("text") ?? ""), Group);
  };
}

/** @param node - Topic. @param text - Literal text. @param Group - Vendor group class. @returns Wrapped lines with the vendor's geometry and attributes. */
function layoutText(node: TextNode, text: string, Group: new () => TextGroup): TextData {
  const { textAutoWrapWidth: limit, emptyTextMeasureHeightText } = node.mindMap.opt;
  const fontSize = Number(node.getStyle("fontSize", false)), align = node.getStyle("textAlign", false);
  const anchor = align === "center" ? "middle" : align === "right" ? "end" : "start";
  const wrapped = withMeasure(node, Group, measure => text.split("\n").map(paragraph => wrapSimpleText(paragraph, limit, measure).join("\n")));
  // A trailing empty line takes no room, as in the vendor.
  const lines = wrapped.join("\n").replace(/\n$/u, "").split("\n");
  const group = new Group();
  let baseline = 0;
  lines.forEach((line, index) => {
    const element = group.text(line || EMPTY_LINE);
    element.addClass("smm-text-node-wrap");
    element.attr("text-anchor", anchor);
    node.style.text(element);
    const top = fontSize * LINE_HEIGHT * index + (LINE_HEIGHT - 1) * fontSize / 2;
    // Lines share one font, so the distance from the top of a line to its baseline is measured once.
    if (index) element.attr("y", top + baseline);
    else { element.y(top); baseline = element.attr("y") - top; }
  });
  const box = group.bbox();
  let height = box.height;
  if (height <= 0) {
    const sample = new Group();
    node.style.text(sample.text(emptyTextMeasureHeightText));
    height = sample.bbox().height;
  }
  const width = Math.min(Math.ceil(box.width), limit);
  height = Math.ceil(height);
  keepBounds(group, box);
  group.attr("data-width", width); group.attr("data-height", height);
  group.attr("data-ismultiLine", lines.length > 1 || text.includes("\n"));
  return { node: group, width, height };
}

/**
 * Keeps the measured bounds of finished text current while the vendor positions it. The vendor measures the group
 * and every line for each move, only to cancel those bounds out again; new text always comes in a new group.
 * @param group - Text whose lines carry no transform of their own. @param box - Its measured bounds.
 */
function keepBounds(group: TextGroup, box: Bounds): void {
  /** @returns Current bounds without a browser layout. */
  group.bbox = () => box;
  /** @param dx - Horizontal delta. @param dy - Vertical delta. @returns The same group. */
  group.dmove = (dx, dy) => {
    group.children().forEach(line => { line.attr("x", line.attr("x") + dx); line.attr("y", line.attr("y") + dy); });
    box.x += dx; box.x2 += dx; box.cx += dx;
    box.y += dy; box.y2 += dy; box.cy += dy;
    return group;
  };
}

/**
 * Measures many candidates in one hidden, styled text element instead of one element per candidate.
 * @param node - Topic whose font applies. @param Group - Vendor group class. @param use - Synchronous work.
 * @returns The work's result, after the element is removed.
 */
function withMeasure<T>(node: TextNode, Group: new () => TextGroup, use: (measure: (line: string) => number) => T): T {
  const group = new Group(), element = group.text("x");
  node.style.text(element);
  const span = element.node.querySelector("tspan") ?? element.node;
  const surface = document.createElementNS(SVG_NAMESPACE, "svg");
  surface.append(group.node);
  measureRoot().append(surface);
  try { return use(line => { span.textContent = line; return group.node.getBBox().width; }); } finally { surface.remove(); }
}
