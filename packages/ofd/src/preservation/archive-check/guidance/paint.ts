import { ofdNamespace } from "../../xml/parse";
import type { SourceElement } from "../../xml/types";

const strokes = ["LineWidth", "Cap", "Join", "MiterLimit", "DashPattern", "DashOffset"];
const colors = ["FillColor", "StrokeColor"];

/** @param node - A drawing in a standard structural part.
 * @returns Explicit decorations that cannot contribute to its paint.
 */
export function idlePaint(node: SourceElement) {
  const remove = new Set<string>();
  if (node.localName === "CompositeObject") {
    for (const field of [...strokes, ...colors, "Stroke", "Fill"]) remove.add(field);
  } else if (["TextObject", "PathObject"].includes(node.localName)
    && ["false", "0"].includes(node.attributes.get("Stroke")?.value ?? (node.localName === "TextObject" ? "false" : "true"))) {
    for (const field of [...strokes, "StrokeColor"]) remove.add(field);
  } else if (["ImageObject", "VideoObject"].includes(node.localName)) {
    remove.add("Fill");
    remove.add("FillColor");
  }
  return {
    attributes: [...node.attributes.keys()].filter(field => remove.has(field)),
    children: node.children.filter(field => field.namespace === ofdNamespace && remove.has(field.localName))
  };
}

/**
 * Extract only direct simple values without inherited draw parameters, pattern references or gradients.
 * The same canonical representation is used to inspect and to write DrawParam records.
 * @param node - A positioned path or piece of native text.
 * @returns A safe attribute tuple and ordered color definitions, or no shareable style.
 */
export function explicitPaint(node: SourceElement) {
  if (!["PathObject", "TextObject"].includes(node.localName) || node.parent?.localName !== "Layer"
    || node.attributes.has("DrawParam") || node.parent.attributes.has("DrawParam")) return;
  const idle = idlePaint(node);
  const attributes = strokes.filter(field => node.attributes.has(field) && !idle.attributes.includes(field));
  const children = colors.flatMap(name => node.children.filter(child =>
    child.localName === name && !idle.children.includes(child)));
  if (!attributes.length && !children.length) return;
  if (children.length !== new Set(children.map(child => child.localName)).size) return;
  let fields = "", inner = "";
  for (const name of attributes) {
    const value = node.attributes.get(name)!.value.trim();
    if (!/^[A-Za-z0-9+ .\-]+$/u.test(value)) return;
    fields += ' ' + name + '="' + value + '"';
  }
  for (const child of children) {
    if (child.namespace !== ofdNamespace || child.children.length || child.text.trim() ||
      !child.attributes.has("Value") || [...child.attributes.keys()].some(key => key !== "Value" && key !== "Alpha")) return;
    const value = child.attributes.get("Value")!.value.trim(), alpha = child.attributes.get("Alpha")?.value;
    if (!/^[0-9 ]+$/u.test(value) || (alpha !== undefined && !/^\d+$/u.test(alpha))) return;
    inner += '<ofd:' + child.localName + ' Value="' + value + '"' + (alpha === undefined ? "" : ' Alpha="' + alpha + '"') + '/>';
  }
  return { attributes, children, definition: fields + '>' + inner + '</ofd:DrawParam>' };
}

/** @param node - Native text drawing.
 * @returns Strictly positive non-identity horizontal factor when there is no translation, shear or rotation.
 */
export function horizontalFactor(node: SourceElement): number | undefined {
  const matrix = node.attributes.get("CTM")?.value.trim().split(/\s+/u).map(Number);
  if (matrix?.length !== 6 || !Number.isFinite(matrix[0]) || matrix[0]! <= 0 || matrix[0] === 1
    || matrix.slice(1).some((value, index) => value !== (index === 2 ? 1 : 0))) return;
  return matrix[0];
}
