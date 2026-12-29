import { TEXCLASS } from '@mathjax/src/js/core/MmlTree/MmlNode.js';
import type { FormulaAdaptor, FormulaElement, FormulaWrapper } from '../engine/types';
import { formulaTransform } from './transform';

/** Middle of the line above the baseline and its thickness, in em of the content it crosses; the same as of one across a whole formula. */
const lineRoom = { middle: 0.214, thickness: 0.048 };

/** Structures whose parts after the first stand off its baseline. */
const scripted = new Set(['mroot', 'msub', 'msup', 'msubsup', 'mmultiscripts']);

/** Structures with parts above and below, some of which are only a stretched symbol of the structure. */
const stacked = new Set(['munder', 'mover', 'munderover']);

/** Line through deleted content, in viewBox units. */
interface DeletionLine {
  /** Identity shared by the parts of one line; undefined for a line of its own. */
  readonly id: string | undefined;
  /** CSS color. */
  readonly color: string;
  /** Left end. */
  readonly left: number;
  /** Right end. */
  readonly right: number;
  /** Baseline of the content, growing downward. */
  readonly baseline: number;
  /** Size of the content relative to the formula. */
  readonly scale: number;
}

/** Heights the lines reach in viewBox units, growing downward. */
export interface DeletionLineExtent {
  /** Highest edge. */
  readonly top: number;
  /** Lowest edge. */
  readonly bottom: number;
}

/**
 * Tells whether a part has a baseline of its own; content under a radical or in brackets shares that of its structure.
 * @param wrapper - Wrapper from the completed layout.
 * @returns Whether a line across the formula misses it.
 */
function standsApart({ node, parent }: FormulaWrapper): boolean {
  const kind = parent?.node.kind ?? '', isFirst = parent?.childNodes[0]?.node === node;
  return node.isKind('mtd') || kind === 'mfrac' || !isFirst && (scripted.has(kind) || stacked.has(kind) && !node.isKind('mo'));
}

/**
 * Draws the lines through deleted content over a finished formula where Word puts them, so they move nothing in it.
 * Neighbouring text and structures share one line that also covers the space around operators, and every level inside a
 * structure has its own. In a formula deleted whole, marked by `data-math-struck-parts` on its root, each part off the
 * main baseline gets a line in the color of the formula; the host draws the one across the whole.
 * @param root - Exact wrapper tree used for the SVG output.
 * @param svg - SVG coordinate owner, which receives the lines.
 * @param adaptor - Matching engine DOM adaptor.
 * @returns How far the lines reach, or undefined when there are none.
 */
export function drawDeletionLines(root: FormulaWrapper, svg: FormulaElement, adaptor: FormulaAdaptor): DeletionLineExtent | undefined {
  const lines: DeletionLine[] = [];
  const isWhole = root.node.attributes.getExplicit('data-math-struck-parts') !== undefined;
  /**
   * Adds the stretch of one part, joining it to the rest of its line. Lines of inner levels lie between two stretches.
   * @param wrapper - Wrapper to cross.
   * @param color - CSS color.
   * @param id - Identity of the line, if other parts can share it.
   */
  function strike(wrapper: FormulaWrapper, color: string, id?: string): void {
    const element = wrapper.dom?.[0], { w, L, R } = wrapper.getBBox();
    if (!element || !(w > 0)) return;
    const [, , , signed, x, baseline] = formulaTransform(element, svg, adaptor), scale = Math.abs(signed), unit = 1000 * scale;
    // The space before it is its own only when it starts with an operator; otherwise it belongs to the operator before.
    const isOperator = wrapper.node.texClass === TEXCLASS.BIN || wrapper.node.texClass === TEXCLASS.REL;
    const left = isOperator ? x - L * unit : x, right = x + (w + R) * unit;
    const index = id === undefined ? -1 : lines.findIndex(line => line.id === id);
    if (index < 0) lines.push({ id, color, left, right, baseline, scale });
    else lines[index] = { ...lines[index]!, right };
  }
  /**
   * Collects deleted content in reading order.
   * @param wrapper - Wrapper from the completed layout.
   */
  function visit(wrapper: FormulaWrapper): void {
    const element = wrapper.dom?.[0];
    const [id, color] = (element && adaptor.getAttribute(element, 'data-math-struck') || '').split(' ');
    if (id && color) strike(wrapper, color, id);
    if (isWhole && standsApart(wrapper)) strike(wrapper, 'currentColor');
    wrapper.childNodes.forEach(visit);
  }
  visit(root);
  const height = lineRoom.thickness * 1000;
  const drawn = lines.map(({ color, left, right, baseline, scale }) => ({
    x: left, y: baseline - (lineRoom.middle * 1000 + height / 2) * scale, width: right - left, height: height * scale, fill: color
  }));
  for (const rect of drawn) adaptor.append(svg, adaptor.node('rect', { ...rect, 'data-math-line': '' }, [], 'http://www.w3.org/2000/svg'));
  return drawn.length === 0 ? undefined
    : { top: Math.min(...drawn.map(rect => rect.y)), bottom: Math.max(...drawn.map(rect => rect.y + rect.height)) };
}
