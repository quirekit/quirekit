import { isMark, isStructure as isReadableStructure } from "../tokens/classify";
import { childrenOf, tagOf } from "../decode/nodes";
import type { OmmlElement, OmmlNode } from "../types";
import { element } from "../xml/build";

/** Attributes of a preserve-order element, keyed `@_name`. */
export type RevisionAttributes = Readonly<Record<string, string>>;

/** One insertion or deletion around some content. */
export interface RevisionLayer {
  /** Whether the content goes when the revision is accepted. */
  readonly deletes: boolean;
  /** Attributes of the revision element. */
  readonly attributes: RevisionAttributes;
}

/**
 * Reads the attributes of an element.
 * @param node - Element.
 * @returns Attributes, empty when it has none.
 */
export function attributesOf(node: OmmlElement): RevisionAttributes {
  return (node[":@"] ?? {}) as RevisionAttributes;
}

/**
 * Reads a revision element; a move reads as the deletion or insertion it amounts to.
 * @param node - Candidate element.
 * @returns Layer, or undefined for any other element.
 */
export function layerOf(node: OmmlNode): RevisionLayer | undefined {
  const tag = tagOf(node);
  if (tag === "w:ins" || tag === "w:moveTo") return { deletes: false, attributes: attributesOf(node as OmmlElement) };
  if (tag === "w:del" || tag === "w:moveFrom") return { deletes: true, attributes: attributesOf(node as OmmlElement) };
  return undefined;
}

/**
 * Puts revisions around content.
 * @param layers - Revisions, the outermost first.
 * @param content - Content.
 * @returns Content inside its revisions.
 */
export function wrap(layers: readonly RevisionLayer[], content: readonly OmmlNode[]): readonly OmmlNode[] {
  return layers.reduceRight<readonly OmmlNode[]>((inside, layer) => (
    [{ ...element(layer.deletes ? "w:del" : "w:ins", inside), ":@": layer.attributes }]
  ), content);
}

/**
 * Takes off the revisions that hold all of some content.
 * @param content - Content that may be inside revisions.
 * @returns The revisions, the outermost first, and what is inside them.
 */
export function unwrap(content: readonly OmmlNode[]): { readonly layers: readonly RevisionLayer[]; readonly inside: readonly OmmlNode[] } {
  const layers: RevisionLayer[] = [];
  let inside = content;
  for (;;) {
    // White space between elements is only indentation.
    const elements = inside.filter(node => tagOf(node) !== undefined);
    const layer = elements.length === 1 ? layerOf(elements[0]!) : undefined;
    if (layer === undefined) return { layers, inside };
    layers.push(layer);
    inside = childrenOf(elements[0] as OmmlElement);
  }
}

/**
 * Reports whether an element draws lines or symbols of its own, with properties in its tag plus `Pr`.
 * @param tag - Element tag.
 * @returns Whether it is such a structure.
 */
export function isStructure(tag: string): boolean {
  return tag === "m:box" || isReadableStructure(tag);
}

/**
 * Reports whether an element is content that shows, unlike bookmarks and other marks.
 * @param tag - Element tag.
 * @returns Whether it shows.
 */
export function isContent(tag: string): boolean {
  return !tag.endsWith("Pr") && !isMark(tag);
}

/**
 * Reports whether an element holds properties.
 * @param node - Element or text.
 * @returns Whether it does.
 */
export function isProperties(node: OmmlNode): boolean {
  return tagOf(node)?.endsWith("Pr") === true;
}

/** Text tags outside and inside a deletion. */
const textTags: readonly (readonly [string, string])[] = [["w:t", "w:delText"], ["w:instrText", "w:delInstrText"]];

/**
 * Writes ordinary text as deletions name it, `w:delText`, or as other places do, `w:t`.
 * @param node - Element or text.
 * @param deleted - Whether it is inside a deletion.
 * @returns Node with its text renamed.
 */
export function retag(node: OmmlNode, deleted: boolean): OmmlNode {
  const tag = tagOf(node);
  if (tag === undefined) return node;
  const renamed = textTags.find(pair => pair[deleted ? 0 : 1] === tag)?.[deleted ? 1 : 0] ?? tag;
  const { [tag]: _children, ...rest } = node as OmmlElement;
  return { [renamed]: childrenOf(node as OmmlElement).map(child => retag(child, deleted)), ...rest };
}
