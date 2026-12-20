import { createQuireInteractionGeometryAuthority, type QuireLayoutSnapshot } from "@quirekit/view-engine";

/**
 * A horizontal insertion caret indicates a vertical text column after page rotation.
 * @param snapshot - The retained snapshot that produced the pointer hit.
 * @param position - Document position returned by hit testing.
 * @returns Whether the text under the pointer uses the vertical I-beam.
 */
export function isMountedVerticalTextPosition(snapshot: QuireLayoutSnapshot, position: number): boolean {
  const rect = createQuireInteractionGeometryAuthority({ snapshot }).caretAtPosition(position)?.rect;
  return rect !== undefined && rect.width > rect.height;
}
