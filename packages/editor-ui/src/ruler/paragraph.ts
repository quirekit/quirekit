import type { EditorRulerIndentation, EditorRulerParagraphDragOptions, EditorRulerParagraphMarkerPositions } from "./types";

/**
 * Projects logical paragraph indentation to page-relative marker positions.
 * @param indentation - Logical start, end and first-line values. @param pageWidth - Paper width.
 * @param left - Left body margin. @param right - Right body margin. @param direction - Paragraph base direction.
 * @returns Four page-relative marker positions.
 */
export function projectEditorRulerParagraphMarkers(indentation: EditorRulerIndentation, pageWidth: number, left: number, right: number,
  direction: "ltr" | "rtl" | "auto"): EditorRulerParagraphMarkerPositions {
  const bodyWidth = pageWidth - left - right, first = indentation.start + indentation.firstLine, end = bodyWidth - indentation.end;
  const toPhysical = direction === "rtl" ? (logical: number) => pageWidth - right - logical : (logical: number) => left + logical;
  return { firstLine: toPhysical(first), hanging: toPhysical(indentation.start), start: toPhysical(indentation.start), end: toPhysical(end) };
}

/**
 * Applies the coupling rules of Word's four paragraph-indentation markers.
 *
 * First-line changes only the signed delta. Hanging changes following lines while preserving the first-line
 * absolute start. Start moves both left-side markers by preserving their delta. End changes only the end inset.
 * @param options - Marker, pointer target, constraints and current values.
 * @returns Complete constrained logical indentation.
 */
export function applyEditorRulerParagraphDrag(options: EditorRulerParagraphDragOptions): EditorRulerIndentation {
  const current = options.indentation, currentFirst = current.start + current.firstLine, currentEnd = options.bodyWidth - current.end;
  const minimum = Math.max(1, options.minimumTextWidth);
  if (options.kind === "first-line") {
    const first = clamp(options.target, 0, currentEnd - minimum);
    return { ...current, firstLine: first - current.start };
  }
  if (options.kind === "hanging") {
    const start = clamp(options.target, 0, currentEnd - minimum);
    return { ...current, start, firstLine: currentFirst - start };
  }
  if (options.kind === "start") {
    const minimumStart = Math.max(0, -current.firstLine), maximumStart = currentEnd - minimum - Math.max(0, current.firstLine);
    return { ...current, start: clamp(options.target, minimumStart, maximumStart) };
  }
  const endPosition = clamp(options.target, Math.max(current.start, currentFirst) + minimum, options.bodyWidth);
  return { ...current, end: options.bodyWidth - endPosition };
}

/**
 * Clamps a number while tolerating reversed imported bounds.
 * @param value - Candidate. @param minimum - Lower bound. @param maximum - Upper bound. @returns Finite constrained value.
 */
function clamp(value: number, minimum: number, maximum: number): number {
  const safeMaximum = Math.max(minimum, maximum);
  return Math.min(Math.max(Number.isFinite(value) ? value : minimum, minimum), safeMaximum);
}
