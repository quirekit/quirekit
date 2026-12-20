import type { QuireMarkCanvasStyle } from "@quirekit/core";
import { encodeLitAstPreservation } from "@quirekit/lit-docx-contract";
import { readRecord } from "./attributes";
import { readTextStylePreservation } from "./preservation";

/**
 * Reads a direct run's manual width from the same retained properties used for
 * round trips. A missing identifier joins adjacent zero-id runs in Word.
 * @param preserved - Original run-property envelope, if retained.
 * @returns A contiguous width group in CSS pixels, or no layout constraint.
 */
export function readRunWidthGroup(preserved: unknown): QuireMarkCanvasStyle["inlineFit"] {
  const children = readRecord(preserved)?.rawChildren;
  if (!Array.isArray(children)) return undefined;
  const element = children.find(child => readRecord(child)?.["w:fitText"] !== undefined);
  const attrs = readRecord(readRecord(element)?.[":@"]);
  if (!attrs) return undefined;
  const val = attrs["@_w:val"], id = attrs["@_w:id"] ?? 0;
  if (!isDecimal(val) || !isDecimal(id) || Number(val) <= 0 || Number(val) > 31680) return undefined;
  return { key: String(Number(id)), width: Number(val) / 15 };
}

/** @param value - XML integer attribute. @returns Whether it denotes an exact decimal integer. */
function isDecimal(value: unknown): boolean {
  return (typeof value === "number" || (typeof value === "string" && /^[+-]?\d+$/u.test(value.trim())))
    && Number.isSafeInteger(Number(value));
}

/**
 * Finds active and temporarily suspended members of a contiguous editing group.
 * @param attrs - One text style's attributes.
 * @returns Group identity and the original setting, if suspended.
 */
export function editableWidthGroup(attrs: Readonly<Record<string, unknown>>) {
  const saved = readTextStylePreservation(attrs.litAstTextStylePreservation);
  const suspended = readRecord(saved?.editable.suspendedWidth);
  const fit = readRunWidthGroup(suspended ? { rawChildren: [suspended.element] } : saved?.attributes._rPrPreservation);
  return fit && { ...fit, scale: suspended?.scale, length: suspended?.length };
}

/**
 * Move the original XML child out of the exportable properties while a complete
 * group has an explicit override. Partial or inherited edits retire it for good.
 * @param attrs - Mutable copy of a group member's attributes.
 * @param edit - Intact group and requested percentage, omitted for permanent release.
 */
export function clearRunWidthGroup(
  attrs: Record<string, unknown>, edit?: { scale: number; length: number; value: number }
): void {
  const saved = readTextStylePreservation(attrs.litAstTextStylePreservation);
  if (!saved) return;
  const attributes = { ...saved.attributes }, editable = { ...saved.editable };
  const raw = { ...readRecord(attributes._rPrPreservation) };
  const children = Array.isArray(raw.rawChildren) ? [...raw.rawChildren] : [];
  const previous = readRecord(editable.suspendedWidth);
  if (previous) {
    if (edit) {
      if (edit.value !== previous.scale) return;
      children.splice(Number(previous.index), 0, previous.element);
    }
    delete editable.suspendedWidth;
  } else {
    if (!readRunWidthGroup(raw)) return;
    const index = children.findIndex(child => readRecord(child)?.["w:fitText"] !== undefined);
    const [element] = children.splice(index, 1);
    if (edit) editable.suspendedWidth = { scale: edit.scale, length: edit.length, index, element };
  }
  if (children.length) raw.rawChildren = children;
  else delete raw.rawChildren;
  if (Object.keys(raw).length) attributes._rPrPreservation = raw;
  else delete attributes._rPrPreservation;
  attrs.litAstTextStylePreservation = Object.keys(attributes).length || editable.suspendedWidth
    ? encodeLitAstPreservation({ attributes, editable }) : null;
}
