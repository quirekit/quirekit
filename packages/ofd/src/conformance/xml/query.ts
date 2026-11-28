import type { XmlElement } from "./types";

/**
 * Lists the element children of an element.
 *
 * @param element - Parent element.
 * @returns Child elements in document order.
 */
export function childElements(element: XmlElement): XmlElement[] {
  return element.children.filter((child): child is XmlElement => child.kind === "element");
}

/**
 * Reads an unprefixed attribute value.
 *
 * @param element - Element carrying the attribute.
 * @param local - Attribute local name.
 * @returns Attribute value, or undefined when absent.
 */
export function attributeValue(element: XmlElement, local: string): string | undefined {
  return element.attributes.find(
    attribute => attribute.namespace === "" && attribute.local === local
  )?.value;
}

/**
 * Concatenates the direct character data of an element.
 *
 * @param element - Element whose text is read.
 * @returns Joined text of direct text children.
 */
export function directText(element: XmlElement): string {
  return element.children.map(child => (child.kind === "text" ? child.value : "")).join("");
}

/**
 * Walks an element tree depth-first, passing each element with its path.
 *
 * @param root - Root element.
 * @param visit - Callback receiving each element, its indexed path and its ancestors.
 */
export function walkElements(
  root: XmlElement,
  visit: (element: XmlElement, path: string, ancestors: readonly XmlElement[]) => void
): void {
  /**
   * Visits one element and recurses into its children.
   *
   * @param element - Current element.
   * @param path - Indexed path of the current element.
   * @param ancestors - Ancestors from the root down to the parent.
   */
  function step(element: XmlElement, path: string, ancestors: readonly XmlElement[]): void {
    visit(element, path, ancestors);
    const seen = new Map<string, number>();
    const lineage = [...ancestors, element];

    for (const child of childElements(element)) {
      const index = (seen.get(child.local) ?? 0) + 1;
      seen.set(child.local, index);
      step(child, `${path}/${child.local}[${index}]`, lineage);
    }
  }
  step(root, `/${root.local}`, []);
}

/**
 * Finds the nearest `ID` attribute on the element or its ancestors.
 *
 * @param element - Element where the issue was found.
 * @param ancestors - Ancestors from the root down to the parent.
 * @returns Nearest identifier, or undefined.
 */
export function nearestId(
  element: XmlElement,
  ancestors: readonly XmlElement[]
): string | undefined {
  for (const candidate of [element, ...[...ancestors].reverse()]) {
    const id = attributeValue(candidate, "ID");
    if (id !== undefined) {
      return id;
    }
  }
  return undefined;
}
