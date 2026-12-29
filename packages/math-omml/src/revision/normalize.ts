import { childrenOf, tagOf } from "../decode/nodes";
import type { OmmlElement, OmmlNode } from "../types";
import { element, withChildren, wordRunProperties } from "../xml/build";
import { isContent, isProperties, isStructure, layerOf, retag, unwrap, wrap, type RevisionLayer } from "./layers";

/** Range marks of a move, which mean nothing once it is a deletion and an insertion. */
const moveRanges = new Set(["w:moveFromRangeStart", "w:moveFromRangeEnd", "w:moveToRangeStart", "w:moveToRangeEnd"]);

/** Content with the revisions around it. */
interface RevisedPart {
  /** Revisions, the outermost first. */
  readonly layers: readonly RevisionLayer[];
  /** Content. */
  readonly content: readonly OmmlNode[];
}

/**
 * Writes the revisions of a formula as Word does. ISO/IEC 29500 puts them around `m:r` and structures; Word writes
 * them inside each `m:r` and, for the symbols of a structure, inside its `m:ctrlPr`. Moves become a deletion and an
 * insertion. A formula without revisions around its content is unchanged.
 * @param formula - `m:oMathPara` or `m:oMath`.
 * @returns Formula with every revision in Word's place.
 */
export function normalizeOmmlRevisions(formula: OmmlElement): OmmlElement {
  return withChildren(formula, normalizeContent(childrenOf(formula), []));
}

/**
 * @param nodes - Children of a formula or an argument.
 * @param outer - Revisions around them, the outermost first.
 * @returns Normalized children.
 */
function normalizeContent(nodes: readonly OmmlNode[], outer: readonly RevisionLayer[]): OmmlNode[] {
  return nodes.flatMap((node): readonly OmmlNode[] => {
    const tag = tagOf(node);
    if (tag === undefined) return [node];
    const own = node as OmmlElement;
    const layer = layerOf(own);
    if (layer !== undefined) return normalizeContent(childrenOf(own), [...outer, layer]);
    if (moveRanges.has(tag)) return [];
    if (tag === "m:r") return normalizeRun(own, outer);
    if (tag === "m:ctrlPr") return [normalizeControl(own, outer)];
    if (tag === "m:oMath" || tag === "m:oMathPara") return [normalizeArgument(own, outer)];
    if (isStructure(tag)) return [normalizeStructure(own, tag, outer)];
    // Ordinary text and content controls cannot hold a revision inside, so it stays around them.
    if (outer.length > 0 && isContent(tag)) {
      const layers = canonical(outer);
      return wrap(layers, [retag(own, layers.some(item => item.deletes))]);
    }
    return [own];
  });
}

/** @param own - Element holding content. @param outer - Revisions around it. @returns Element with normalized content. */
function normalizeArgument(own: OmmlElement, outer: readonly RevisionLayer[]): OmmlElement {
  return withChildren(own, normalizeContent(childrenOf(own), outer));
}

/**
 * @param own - Structure.
 * @param tag - Its tag.
 * @param outer - Revisions around it.
 * @returns Structure with the revisions on its symbols and in its arguments.
 */
function normalizeStructure(own: OmmlElement, tag: string, outer: readonly RevisionLayer[]): OmmlElement {
  const name = `${tag}Pr`;
  const children = childrenOf(own).map((part): OmmlNode => {
    const partTag = tagOf(part);
    if (partTag === undefined) return part;
    if (partTag === name) return normalizeProperties(part as OmmlElement, outer);
    if (partTag === "m:mr") {
      return withChildren(part as OmmlElement, childrenOf(part as OmmlElement).map(cell => (
        tagOf(cell) === undefined ? cell : normalizeArgument(cell as OmmlElement, outer)
      )));
    }
    return isProperties(part) ? part : normalizeArgument(part as OmmlElement, outer);
  });
  const missing = outer.length > 0 && children.every(part => tagOf(part) !== name);
  return withChildren(own, missing ? [normalizeProperties(element(name), outer), ...children] : children);
}

/** @param own - Properties of a structure. @param outer - Revisions around it. @returns Properties with a marked `m:ctrlPr`. */
function normalizeProperties(own: OmmlElement, outer: readonly RevisionLayer[]): OmmlElement {
  const children = childrenOf(own);
  if (children.some(part => tagOf(part) === "m:ctrlPr")) {
    return withChildren(own, children.map(part => tagOf(part) === "m:ctrlPr" ? normalizeControl(part as OmmlElement, outer) : part));
  }
  return outer.length === 0 ? own : withChildren(own, [...children, normalizeControl(element("m:ctrlPr"), outer)]);
}

/** @param own - `m:ctrlPr`. @param outer - Revisions around its structure. @returns `m:ctrlPr` holding them. */
function normalizeControl(own: OmmlElement, outer: readonly RevisionLayer[]): OmmlElement {
  const { layers: inner, inside } = unwrap(childrenOf(own));
  const layers = canonical([...outer, ...inner]);
  const empty = inside.every(node => tagOf(node) === undefined);
  return withChildren(own, wrap(layers, layers.length > 0 && empty ? [wordRunProperties] : inside));
}

/**
 * Keeps the innermost revision of each kind, the insertion around the deletion.
 * @param layers - Revisions, the outermost first.
 * @returns At most one insertion and one deletion.
 */
function canonical(layers: readonly RevisionLayer[]): readonly RevisionLayer[] {
  return [...layers.filter(layer => !layer.deletes).slice(-1), ...layers.filter(layer => layer.deletes).slice(-1)];
}

/**
 * Normalizes one run, in pieces when only part of it is revised.
 * @param own - `m:r`.
 * @param outer - Revisions around it.
 * @returns Runs that are each revised as a whole.
 */
function normalizeRun(own: OmmlElement, outer: readonly RevisionLayer[]): readonly OmmlNode[] {
  const children = childrenOf(own);
  if (outer.length === 0 && children.every(node => layerOf(node) === undefined)) return [own];
  const style = children.filter(node => tagOf(node) === "m:rPr");
  const pieces: RevisedPart[] = [];
  // A revision around the formatting alone speaks of the text after it, and formatting outside a revision is also
  // that of the text inside.
  let layers: readonly RevisionLayer[] = [];
  let format: readonly OmmlNode[] = [];
  for (const part of flatten(children.filter(node => tagOf(node) !== "m:rPr"), [])) {
    format = part.content.filter(node => tagOf(node) === "w:rPr").slice(-1).concat(format).slice(0, 1);
    const text = part.content.filter(node => tagOf(node) !== "w:rPr");
    if (text.length === 0) layers = part.layers;
    else pieces.push({ layers: part.layers.length === 0 ? layers : part.layers, content: [...format, ...text] });
  }
  if (pieces.length === 0) pieces.push({ layers, content: format });
  return pieces.map(piece => withChildren(own, [...style, ...wrap(canonical([...outer, ...piece.layers]), piece.content)]));
}

/**
 * Lays out nested revisions flat.
 * @param nodes - Children of a run or a revision.
 * @param outer - Revisions around them.
 * @returns Parts, neighbours with the same revisions together.
 */
function flatten(nodes: readonly OmmlNode[], outer: readonly RevisionLayer[]): RevisedPart[] {
  const parts: RevisedPart[] = [];
  let plain: OmmlNode[] | undefined;
  for (const node of nodes) {
    // White space outside text elements is only indentation.
    if (tagOf(node) === undefined) continue;
    const layer = layerOf(node);
    if (layer === undefined) {
      if (plain === undefined) parts.push({ layers: outer, content: plain = [] });
      plain.push(node);
      continue;
    }
    plain = undefined;
    const children = childrenOf(node as OmmlElement);
    const layers = [...outer, layer];
    // An empty revision holds the whole run.
    parts.push(...(children.length === 0 ? [{ layers, content: [] }] : flatten(children, layers)));
  }
  return parts;
}
