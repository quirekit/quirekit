import { child, childrenOf, tagOf } from "../decode/nodes";
import type { OmmlElement, OmmlNode } from "../types";
import { withChildren } from "../xml/build";
import { attributesOf, isContent, isProperties, isStructure, retag, unwrap, wrap, type RevisionAttributes } from "./layers";

/** Revisions of one unit: an `m:r`, the symbols of a structure, or ordinary text inside a revision. */
export interface RevisedUnit {
  /** Attributes of the insertion around it. */
  readonly insertion: RevisionAttributes | undefined;
  /** Attributes of the deletion around it. */
  readonly deletion: RevisionAttributes | undefined;
  /** Attributes of its formatting change. */
  readonly format: RevisionAttributes | undefined;
}

/** What stays of a unit that is not removed. */
export interface UnitFate {
  /** Whether its insertion stays pending. */
  readonly insertion: boolean;
  /** Whether its deletion stays pending. */
  readonly deletion: boolean;
  /** Whether its formatting change is accepted or rejected; undefined leaves it pending. */
  readonly format?: boolean | undefined;
  /** Rewrites what stays, inside the revisions that stay pending. */
  readonly show?: ((content: readonly OmmlNode[]) => readonly OmmlNode[]) | undefined;
}

/** Decides one unit, numbered in document order with a structure before its content; null removes it. */
export type DecideUnit = (index: number, unit: RevisedUnit) => UnitFate | null;

/** Leaves a unit and its revisions as they are. */
export const keptUnit: UnitFate = { insertion: true, deletion: true };

/**
 * Rewrites a normalized formula unit by unit.
 * @param formula - Formula whose revisions are where Word writes them.
 * @param decide - Decision on each unit.
 * @returns Rewritten formula, or null when nothing is left of it.
 */
export function settleOmml(formula: OmmlElement, decide: DecideUnit): OmmlElement | null {
  const settler = new Settler(decide);
  const result = withChildren(formula, settler.content(childrenOf(formula)));
  return settler.removed && !hasContent(result) ? null : result;
}

/** @param node - Formula. @returns Whether it still holds content. */
function hasContent(node: OmmlElement): boolean {
  return childrenOf(node).some((part) => {
    const tag = tagOf(part);
    if (tag === undefined) return false;
    if (tag === "m:oMath") return hasContent(part as OmmlElement);
    if (tag === "m:r") return childrenOf(part as OmmlElement).some(own => tagOf(own) !== undefined && !isProperties(own));
    // A deletion here is still pending.
    return tag === "w:del" || isContent(tag);
  });
}

/** One pass over a formula. */
class Settler {
  /** Whether a unit was removed; a formula that was empty before does not go for a decision elsewhere. */
  removed = false;
  /** Index of the next unit. */
  private next = 0;

  /** @param decide - Decision on each unit. */
  constructor(private readonly decide: DecideUnit) {}

  /**
   * @param nodes - Children of a formula or an argument.
   * @returns What stays of them.
   */
  content(nodes: readonly OmmlNode[]): OmmlNode[] {
    return nodes.flatMap((node): readonly OmmlNode[] => {
      const tag = tagOf(node);
      if (tag === undefined) return [node];
      const own = node as OmmlElement;
      if (tag === "m:r") {
        const children = childrenOf(own);
        const kept = this.unit(children.filter(item => tagOf(item) !== "m:rPr"));
        return kept === null ? [] : [withChildren(own, [...children.filter(item => tagOf(item) === "m:rPr"), ...kept])];
      }
      if (tag === "m:ctrlPr") {
        const kept = this.unit(childrenOf(own));
        return kept === null ? [] : [withChildren(own, kept)];
      }
      if (tag === "w:ins" || tag === "w:del") return (this.unit([own]) ?? []).map(item => retag(item, isDeleted(item)));
      if (tag === "m:oMath" || tag === "m:oMathPara") return this.formula(own);
      return isStructure(tag) ? this.structure(own, tag) : [own];
    });
  }

  /** @param own - Formula inside another. @returns What stays of it. */
  private formula(own: OmmlElement): readonly OmmlNode[] {
    const removedBefore = this.removed;
    this.removed = false;
    const result = withChildren(own, this.content(childrenOf(own)));
    const stays = !this.removed || hasContent(result);
    this.removed ||= removedBefore;
    return stays ? [result] : [];
  }

  /**
   * @param own - Structure.
   * @param tag - Its tag.
   * @returns The structure, or what stays in its arguments when the structure itself goes.
   */
  private structure(own: OmmlElement, tag: string): readonly OmmlNode[] {
    const name = `${tag}Pr`;
    const properties = child(own, name);
    const control = properties === undefined ? undefined : child(properties, "m:ctrlPr");
    const kept = this.unit(control === undefined ? [] : childrenOf(control));
    if (kept === null) {
      return argumentsOf(own).flatMap(argument => this.content(childrenOf(argument)))
        .filter(node => tagOf(node) !== undefined && !isProperties(node));
    }
    return [withChildren(own, childrenOf(own).map((part): OmmlNode => {
      const partTag = tagOf(part);
      if (partTag === undefined) return part;
      const element = part as OmmlElement;
      if (partTag === name) {
        return withChildren(element, childrenOf(element).map(item => item === control ? withChildren(control!, kept) : item));
      }
      if (partTag === "m:mr") {
        return withChildren(element, childrenOf(element).map(cell => (
          tagOf(cell) === undefined ? cell : withChildren(cell as OmmlElement, this.content(childrenOf(cell as OmmlElement)))
        )));
      }
      return isProperties(part) ? part : withChildren(element, this.content(childrenOf(element)));
    }))];
  }

  /**
   * @param content - One unit with the revisions around it.
   * @returns What stays of it, or null when it goes.
   */
  private unit(content: readonly OmmlNode[]): readonly OmmlNode[] | null {
    const { layers, inside } = unwrap(content);
    const format = inside.find(node => tagOf(node) === "w:rPr");
    const change = format === undefined ? undefined : child(format as OmmlElement, "w:rPrChange");
    const fate = this.decide(this.next++, {
      insertion: layers.find(layer => !layer.deletes)?.attributes,
      deletion: layers.find(layer => layer.deletes)?.attributes,
      format: change === undefined ? undefined : attributesOf(change)
    });
    if (fate === null) {
      this.removed = true;
      return null;
    }
    const settled = fate.format === undefined ? inside : settleFormat(inside, fate.format);
    return wrap(layers.filter(layer => layer.deletes ? fate.deletion : fate.insertion), fate.show?.(settled) ?? settled);
  }
}

/** @param node - Kept revision or text. @returns Whether its text is still deleted. */
function isDeleted(node: OmmlNode): boolean {
  return tagOf(node) === "w:del" || (tagOf(node) !== undefined && child(node as OmmlElement, "w:del") !== undefined);
}

/** @param structure - Structure. @returns Its arguments in order, the cells of a matrix row by row. */
function argumentsOf(structure: OmmlElement): readonly OmmlElement[] {
  return childrenOf(structure).filter(part => tagOf(part) !== undefined && !isProperties(part)).flatMap(part => (
    tagOf(part) === "m:mr" ? childrenOf(part as OmmlElement).filter(cell => tagOf(cell) !== undefined) : [part]
  )) as OmmlElement[];
}

/**
 * Settles a formatting change: accepting drops its record, rejecting puts the recorded formatting back.
 * @param content - Content of a unit.
 * @param accept - Decision.
 * @returns Settled content.
 */
function settleFormat(content: readonly OmmlNode[], accept: boolean): readonly OmmlNode[] {
  return content.map((node) => {
    if (tagOf(node) !== "w:rPr") return node;
    const format = node as OmmlElement;
    const change = child(format, "w:rPrChange");
    if (change === undefined) return node;
    if (accept) return withChildren(format, childrenOf(format).filter(item => item !== change));
    const before = child(change, "w:rPr");
    return withChildren(format, before === undefined ? [] : childrenOf(before));
  });
}
