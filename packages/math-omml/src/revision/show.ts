import { child, childrenOf, tagOf } from "../decode/nodes";
import { deletionLineTag } from "../tokens/object";
import type { OmmlElement, OmmlNode } from "../types";
import { element, withChildren } from "../xml/build";
import { readUnits } from "./changes";
import { isProperties } from "./layers";
import { normalizeOmmlRevisions } from "./normalize";
import { keptUnit, settleOmml } from "./settle";
import type { FormulaRevision } from "./types";

/** How one unit shows its revisions. */
interface RevisionLook {
  /** Color of text and strokes. */
  readonly color: string;
  /** Color of the line through it; undefined unless it was deleted. */
  readonly struck: string | undefined;
}

/**
 * Turns the insertions and deletions of a formula into visible formatting: all content stays, in its reviewer's color,
 * and deleted content is struck through. As Word shows formulas, and unlike its text, inserted content has no line,
 * what one reviewer inserted and another deleted looks deleted only, and changed formatting has no mark.
 * @param formula - Formula in either spelling of its revisions.
 * @param ink - `#RRGGBB` color of the reviewer of a revision; undefined to leave the revision as it is.
 * @returns Formula for display only.
 */
export function showOmmlRevisions(formula: OmmlElement, ink: (revision: FormulaRevision) => string | undefined): OmmlElement {
  const normal = normalizeOmmlRevisions(formula);
  const units = readUnits(normal);
  /** @param revision - Revision of a unit. @returns Its color. */
  const colorOf = (revision: FormulaRevision | undefined) => revision === undefined ? undefined : ink(revision);
  return settleOmml(normal, (index) => {
    const unit = units[index]!;
    const struck = colorOf(unit.deletion), color = struck ?? colorOf(unit.insertion);
    return color === undefined ? keptUnit : { insertion: false, deletion: false, show: content => putOn({ color, struck }, content) };
  }) ?? normal;
}

/** @param node - Node. @returns Whether it holds elements of content, as ordinary runs inside a revision do. */
function holdsElements(node: OmmlNode): node is OmmlElement {
  return tagOf(node) !== undefined && !isProperties(node) && childrenOf(node as OmmlElement).some(item => tagOf(item) !== undefined);
}

/**
 * Writes a look into the `w:rPr` of one unit.
 * @param look - Look of the unit.
 * @param content - Content of the unit without its revisions.
 * @returns Formatted content.
 */
function putOn(look: RevisionLook, content: readonly OmmlNode[]): readonly OmmlNode[] {
  if (content.some(holdsElements)) return content.map(node => holdsElements(node) ? withChildren(node, putOn(look, childrenOf(node))) : node);
  const format = content.find(node => tagOf(node) === "w:rPr") as OmmlElement | undefined;
  /** @param tag - Element name. @param color - Color. @returns Element with the color as its value. */
  const colored = (tag: string, color: string) => element(tag, [], { "w:val": color.slice(1) });
  const own = format === undefined ? [] : childrenOf(format).filter(item => item !== child(format, "w:color"));
  return [
    element("w:rPr", [...own, colored("w:color", look.color), ...look.struck === undefined ? [] : [colored(deletionLineTag, look.struck)]]),
    ...content.filter(node => node !== format)
  ];
}
