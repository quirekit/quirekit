import { editorRulerClass } from "./class-names";
import type { EditorRulerAppearance, EditorRulerScaleElements, EditorRulerScaleGeometry, EditorRulerScaleLabel } from "./types";

/** Minimum pixel distance between two labels before the scale thins them out. */
const labelSpacing = 28;

/**
 * Creates one full-page ruler scale whose zero point is the body start.
 * @param document - Owning document. @param appearance - Host naming.
 * @returns Stable scale DOM.
 */
export function createEditorRulerScale(document: Document, appearance: Pick<EditorRulerAppearance, "legacyClassPrefix">): EditorRulerScaleElements {
  const root = document.createElement("span"), labels = document.createElement("span");
  root.className = editorRulerClass("scale", appearance);
  labels.className = editorRulerClass("labels", appearance);
  root.append(labels);
  return { root, labels };
}

/**
 * Projects ticks and labels across the complete paper.
 * @param scale - Stable scale DOM. @param geometry - Page, margin and unit geometry, with the rendered width.
 * @param appearance - Host naming.
 */
export function renderEditorRulerScale(scale: EditorRulerScaleElements, geometry: EditorRulerScaleGeometry & { readonly pageWidthPixels: number },
  appearance: Pick<EditorRulerAppearance, "legacyClassPrefix">): void {
  const pixelsPerUnit = geometry.pageWidthPixels / geometry.pageWidth, intervals = resolveIntervals(geometry);
  scale.root.style.left = "0";
  scale.root.style.right = "0";
  scale.root.style.setProperty("--qk-editor-ruler-origin", `${geometry.left * pixelsPerUnit}px`);
  scale.root.style.setProperty("--qk-editor-ruler-minor", `${intervals.minor * pixelsPerUnit}px`);
  scale.root.style.setProperty("--qk-editor-ruler-middle", `${intervals.middle * pixelsPerUnit}px`);
  scale.root.style.setProperty("--qk-editor-ruler-major", `${intervals.major * pixelsPerUnit}px`);
  scale.labels.replaceChildren();
  for (const item of projectEditorRulerScaleLabels(geometry)) {
    const label = scale.labels.ownerDocument.createElement("span");
    label.className = editorRulerClass("number", appearance);
    label.style.left = `${item.position * pixelsPerUnit}px`;
    label.textContent = item.text;
    scale.labels.append(label);
  }
}

/**
 * Projects unsigned body-origin labels on both the margin and writable sides.
 *
 * Character rulers label odd character positions like the East Asian WPS/Word convention; metric rulers label
 * each full centimetre. Zero is omitted because the margin boundary already marks the origin.
 * @param geometry - Page, margin and unit geometry.
 * @returns Page-relative labels in ascending order.
 */
export function projectEditorRulerScaleLabels(geometry: EditorRulerScaleGeometry): readonly EditorRulerScaleLabel[] {
  const labels: EditorRulerScaleLabel[] = [];
  const character = geometry.unit === "character";
  const step = character ? geometry.characterPitch : geometry.unitsPerCentimeter;
  const labelStep = character ? 2 : 1;
  const labelPixels = geometry.pageWidthPixels === undefined ? labelSpacing : labelStep * step * geometry.pageWidthPixels / geometry.pageWidth;
  const stride = Math.max(1, Math.ceil(labelSpacing / Math.max(1, labelPixels)));
  const firstLabel = character ? labelStep * stride - 1 : stride;
  const maxDistance = Math.max(geometry.left, geometry.pageWidth - geometry.left);
  for (let value = firstLabel; value * step <= maxDistance + 0.001; value += labelStep * stride) {
    const distance = value * step, leftPosition = geometry.left - distance, rightPosition = geometry.left + distance;
    if (leftPosition >= 0) labels.push({ position: leftPosition, text: String(value) });
    if (rightPosition <= geometry.pageWidth) labels.push({ position: rightPosition, text: String(value) });
  }
  return labels.sort((left, right) => left.position - right.position);
}

/**
 * Resolves tick density from the display unit only.
 * @param geometry - Display unit, character pitch and metric scale. @returns Minor, middle and major tick intervals.
 */
function resolveIntervals(geometry: Pick<EditorRulerScaleGeometry, "unit" | "characterPitch" | "unitsPerCentimeter">) {
  if (geometry.unit === "character") return { minor: geometry.characterPitch / 2, middle: geometry.characterPitch, major: geometry.characterPitch * 2 };
  return { minor: geometry.unitsPerCentimeter / 10, middle: geometry.unitsPerCentimeter / 2, major: geometry.unitsPerCentimeter };
}
