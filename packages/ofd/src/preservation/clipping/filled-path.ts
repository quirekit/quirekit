import { ofdNamespace } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import type { SourceFilledClipPath } from "./types";

/**
 * Recognizes a clip area whose path geometry is independent of paint resources.
 * @param clip - Native Clip element.
 * @returns The single explicitly filled and unstroked Path or undefined when more evidence is needed.
 */
export function sourceFilledClipPath(clip: SourceElement): SourceFilledClipPath | undefined {
  if (clip.namespace !== ofdNamespace || clip.localName !== "Clip" || !onlyClipAttributes(clip, [])) return undefined;
  const area = onlyChild(clip, "Area"), path = area && onlyChild(area, "Path");
  const data = path && onlyChild(path, "AbbreviatedData");
  if (!area || !path || !data || !onlyClipAttributes(area, ["CTM"])
    || !onlyClipAttributes(path, ["Boundary", "CTM", "Stroke", "Fill", "Rule"])
    || !["true", "1"].includes(path.attributes.get("Fill")?.value.trim() ?? "")
    || !["false", "0"].includes(path.attributes.get("Stroke")?.value.trim() ?? "")
    || !onlyClipAttributes(data, []) || data.children.length) return undefined;
  return { area, path, data: data.text };
}

/** @param node - Clipping element. @param names - Understood unqualified attributes.
 * @returns Whether other attributes are limited to namespace declarations.
 */
export function onlyClipAttributes(node: SourceElement, names: readonly string[]): boolean {
  return [...node.attributes.keys()].every(name => names.includes(name) || name === "xmlns" || name.startsWith("xmlns:"));
}

/** @param container - Clipping wrapper. @param name - Required child local name.
 * @returns The sole element child when its name and namespace match.
 */
function onlyChild(container: SourceElement, name: string): SourceElement | undefined {
  const child = container.children[0];
  if (container.children.length !== 1 || child?.namespace !== ofdNamespace || child.localName !== name) {
    return undefined;
  }
  return child;
}
