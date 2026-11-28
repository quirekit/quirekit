import type { WordParagraphFrame } from "../types";

const stringFields = {
  dropCap: ["none", "drop", "margin"],
  wrap: ["auto", "notBeside", "around", "tight", "through", "none"],
  hAnchor: ["text", "margin", "page"],
  vAnchor: ["text", "margin", "page"],
  xAlign: ["left", "center", "right", "inside", "outside"],
  yAlign: ["inline", "top", "center", "bottom", "inside", "outside"],
  hRule: ["auto", "atLeast", "exact"]
} as const;
const lengthFields = ["w", "h", "x", "y", "hSpace", "vSpace"] as const;

/**
 * Reads a Word paragraph frame (ISO/IEC 29500-1 §17.3.1.11), keeping only legal values.
 *
 * @param value - Candidate frame record; lengths in twips.
 * @returns Frame with the fields the source wrote, or null when the value is not a frame.
 */
export function resolveWordParagraphFrame(value: unknown): WordParagraphFrame | null {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
  const source = value as Readonly<Record<string, unknown>>;
  const frame: Record<string, unknown> = {};
  for (const [field, legal] of Object.entries(stringFields)) {
    if ((legal as readonly string[]).includes(source[field] as string)) frame[field] = source[field];
  }
  for (const field of lengthFields) {
    const length = source[field];
    if (typeof length === "number" && Number.isFinite(length)) frame[field] = Math.round(length);
  }
  if (Number.isInteger(source.lines) && (source.lines as number) > 0) frame.lines = source.lines;
  if (typeof source.anchorLock === "boolean") frame.anchorLock = source.anchorLock;
  return frame as WordParagraphFrame;
}

/**
 * @param left - First frame, or null.
 * @param right - Second frame, or null.
 * @returns Whether both describe the same frame, so adjacent paragraphs share it.
 */
export function equalWordParagraphFrames(left: WordParagraphFrame | null | undefined, right: WordParagraphFrame | null | undefined): boolean {
  if (left == null || right == null) return left == right;
  const keys = new Set([...Object.keys(left), ...Object.keys(right)]);
  return [...keys].every(key => left[key as keyof WordParagraphFrame] === right[key as keyof WordParagraphFrame]);
}
