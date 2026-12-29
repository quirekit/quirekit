import { Children, createElement as h } from "react";
import type { ElementType, ReactNode } from "react";
import type { SyntaxNode } from "@lezer/common";
import { quireRichProseComponents, QuireProseSource } from "@quirekit/ui-react";
import type { MarkdownComponents, MarkdownComponentProps } from "../types";

/** @param attributes - Sanitized semantic properties. @returns React DOM spelling, with no internal source metadata. */
function domProperties(attributes: Record<string, unknown>): Record<string, unknown> {
  const result = { ...attributes };
  for (const key of ["code", "language", "node"]) delete result[key];
  if (result.class !== undefined) { result.className = result.class; delete result.class; }
  if (result.style && typeof result.style === "object") result.style = Object.fromEntries(Object.entries(result.style).map(([key, value]) => [key.replace(/-([a-z])/gu, (_match, letter: string) => letter.toUpperCase()), value]));
  if (result.checked !== undefined) result.readOnly = true;
  return result;
}

/** @param props - Validated source and projected children. @returns The open variant with the same code slot and copy target. */
function ExpandedSource({ children, ...props }: MarkdownComponentProps): ReactNode {
  return source(props, children, true);
}

/** Document readers expand source blocks without disclosing front matter. */
export const expandedCodeComponents: MarkdownComponents = Object.freeze({ pre: ExpandedSource });

/** @param attributes - Validated source and language. @param children - Trusted code component or sanitized HTML descendants.
 * @param open - Initial disclosure only. @returns A source body independent of its plain-text clipboard value. */
function source(attributes: Record<string, unknown>, children: ReactNode, open = false): ReactNode {
  return h(QuireProseSource, {
    ...domProperties(attributes), code: String(attributes.code ?? ""), defaultCollapsed: !open,
    ...(typeof attributes.language === "string" && { language: attributes.language }),
  }, children);
}

const prose: Readonly<Record<string, ElementType>> = quireRichProseComponents;
const defaults: Readonly<Record<string, ElementType>> = {
  img: quireRichProseComponents.img, pre: QuireProseSource, table: quireRichProseComponents.table,
};

/** @param components - Trusted local overrides. @param node - Canonical source owner. @param tag - Semantic tag.
 * @param attributes - Validated properties. @param children - Projected content.
 * @returns A native element or registered component, without raw HTML or template execution. */
export function renderElement(components: MarkdownComponents | undefined, node: SyntaxNode, tag: string,
  attributes: Record<string, unknown> = {}, children?: ReactNode): ReactNode {
  const component = components?.[tag] ?? defaults[tag];
  if (component && typeof component !== "string" && component !== prose[tag]) {
    const props = { ...attributes, node: Object.freeze({ type: node.name, from: node.from, to: node.to }) } as MarkdownComponentProps;
    return h(component, props, Children.toArray(children));
  }
  if (component === QuireProseSource) return source(attributes, children);
  const props = domProperties(attributes), output = typeof component === "string" ? component : component ? prose[tag]! : tag;
  const native = typeof output === "string" ? output : tag;
  if (["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "param", "source", "track", "wbr"].includes(native)) return h(output, props);
  return h(output, props, Children.toArray(children));
}
