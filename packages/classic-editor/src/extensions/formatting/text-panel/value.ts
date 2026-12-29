import { readUnderlineAttributes } from "@quirekit/extension-underline";
import type { ClassicSelectedTextSegment } from "../../typography/effective-format/types";
import { equalAttributeValue } from "./equal";

/**
 * Projects one scalar or mark switch over the selection captured by the active panel.
 * @param segments - Actual selection runs or a caret sample.
 * @param name - Mark owner.
 * @param field - Optional scalar attribute.
 * @param fallback - Default when the attribute is absent.
 * @returns Uniform selection value, or undefined when values differ.
 */
export function classicMarkValue(
  segments: readonly ClassicSelectedTextSegment[], name: string, field?: string, fallback: unknown = null
): unknown {
  const values = segments.map(segment => {
    const mark = segment.marks.find(item => item.type.name === name);
    const attrs = mark && name === "underline" ? readUnderlineAttributes(mark.attrs) : mark?.attrs;
    return field ? attrs?.[field as keyof typeof attrs] ?? fallback : !!mark;
  });
  return values.every(item => equalAttributeValue(item, values[0])) ? values[0] : undefined;
}
