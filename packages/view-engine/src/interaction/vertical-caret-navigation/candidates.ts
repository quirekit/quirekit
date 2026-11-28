import type { QuireDocumentPosition } from "@quirekit/renderer";
import { isSameNavigationStory } from "./story";
import { isSameQuireWritingModeFlow } from "@quirekit/layout/writing-mode";
import { findNearestCandidateOnAdjacentLine } from "./adjacent-line";
import { collectVerticalCaretCandidates } from "./collect";
import { selectCurrentVerticalCaretCandidate } from "./current";
import type { QuireVerticalCaretNavigationOptions } from "../types";

/**
 * Resolves visual-line caret movement from retained and fallback caret candidates.
 *
 * @param options - Snapshot, current document position, direction, and retained context.
 * @returns Nearest document position on the adjacent visual line, or null.
 */
export function resolveQuireVerticalCaretPositionFromCandidates(
  options: QuireVerticalCaretNavigationOptions
): QuireDocumentPosition | null {
  const candidates = collectVerticalCaretCandidates(
    options.snapshot.root.children ?? []
  );
  const currentCandidate = selectCurrentVerticalCaretCandidate(
    candidates,
    options
  );

  if (currentCandidate === null) {
    return null;
  }

  const story = candidates.filter(candidate => isSameNavigationStory(candidate.storyRegion, currentCandidate.storyRegion));
  // A caret in a vertical column steps through that column before leaving it.
  const column = story.filter(candidate => isSameQuireWritingModeFlow(candidate, currentCandidate));
  const targetCandidate = (column.length === 0 ? null : findNearestCandidateOnAdjacentLine(column, currentCandidate, currentCandidate.rect.x, options.direction))
    ?? findNearestCandidateOnAdjacentLine(story, currentCandidate, currentCandidate.rect.x, options.direction);

  return targetCandidate?.position ?? null;
}
