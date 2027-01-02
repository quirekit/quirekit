import type { SimpleNode } from "./types";

/** Vendor tag text element. */
interface TagText { /** @param value - Fill colour. @returns Same element. */ fill(value: { /** CSS colour. */ color: string }): unknown }
/** Vendor style members that colour a tag. */
interface TagStyle {
  /** @param text - Tag text. @param style - Merged tag style. */
  tagText(text: TagText, style: { /** Text colour. */ color?: string }): void;
}

const installed = new WeakSet<object>();

/**
 * Lets a tag choose its text colour; the vendor always writes white, which disappears on light labels.
 * The method lives on the vendor's shared style prototype, which only a created node can reach.
 * @param node - Any created vendor node.
 */
export function installSimpleTagText(node: SimpleNode): void {
  const prototype = Object.getPrototypeOf(node.style) as TagStyle;
  if (installed.has(prototype)) return;
  const original = prototype.tagText;
  if (typeof original !== "function") throw new Error("Unsupported SimpleMindMap tag style");
  installed.add(prototype);
  prototype.tagText = function tagText(this: TagStyle, text, style): void {
    original.call(this, text, style);
    if (style.color) text.fill({ color: style.color });
  };
  // This node drew its tags before the method was in place.
  const tags = (node.getData("tag") ?? []) as readonly { /** Tag colours. */ readonly style: { /** Text colour. */ readonly color?: string } }[];
  tags.forEach((tag, index) => {
    if (tag.style.color) node._tagData?.[index]?.node.node.querySelector("text")?.setAttribute("fill", tag.style.color);
  });
}
