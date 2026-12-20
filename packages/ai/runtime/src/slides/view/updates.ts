import type { QuireAiSlidesPlannedStep } from "../edit/plan";
import { packageNotes } from "./preflight";
import type { QuireAiSlidesDocument, QuireAiSlidesSlide, QuireAiSlidesSnapshot, QuireAiSlidesStepOutcome } from "../types";
import { nameShapes } from "./builds";
import { designNoteLine } from "./design";
import { renderShape } from "./shape";
import { deckHeader, renderQuireAiSlidesView, slideDiagnostics, type QuireAiSlidesIdentity } from "./view";

const motionFacts = new Set(["many-clicks", "split-item", "box-apart", "animated-furniture", "build-order"]);

/**
 * @param slide - A page whose animation was replaced.
 * @param identity - Object ids used to investigate any failed checks.
 * @returns Click count and animation-specific exceptions, without the unchanged slide contents.
 */
function motionSummary(slide: QuireAiSlidesSlide, identity: QuireAiSlidesIdentity): string {
  const builds = slide.builds ?? [];
  const clicks = builds.filter(step => step.start === "click").length;
  const issues = (slide.design?.facts ?? []).filter(fact => motionFacts.has(fact.kind));
  const notes = issues.map(fact => designNoteLine(fact, id => identity.shape(slide.key, id), ids => nameShapes(slide, identity, ids)));
  return [`[${identity.slide(slide.key)}] ${clicks} click(s), ${builds.length} builds`, ...notes].join("; ");
}

/**
 * Returns the union of actual writes. A full page takes precedence over a text-only receipt
 * and includes its own builds. Failed operations and insertion anchors never expand this set.
 * @param before - Snapshot used to plan the call.
 * @param after - Measured result after the transaction.
 * @param identity - Stable ids for the conversation.
 * @param steps - Planned writes, including expansions of a single operation.
 * @param outcomes - Editor outcomes aligned with the steps.
 * @param document - Optional host for checking the written package parts.
 * @returns Updated objects, new or redrawn slides, and motion summaries.
 */
export function renderSlideUpdates(before: QuireAiSlidesSnapshot, after: QuireAiSlidesSnapshot, identity: QuireAiSlidesIdentity,
  steps: readonly QuireAiSlidesPlannedStep[], outcomes: readonly QuireAiSlidesStepOutcome[], document?: QuireAiSlidesDocument): string {
  const existing = new Set(before.slides.map(slide => slide.key));
  const full = new Set(after.slides.filter(slide => !existing.has(slide.key)).map(slide => slide.key));
  const animated = new Set<string>();
  const text = new Map<string, Set<number>>();
  const header = deckHeader(after).join("\n") !== deckHeader(before).join("\n");
  // Commands without a slide use an insertion anchor for review. Only a slide target
  // is a reason to echo that page, and newly created pages are already in full.
  steps.forEach(({ slide, step }, index) => {
    const outcome = outcomes[index];
    if (!outcome?.ok || !outcome.changed) return;
    if (outcome.animated) {
      for (const key of outcome.animated) animated.add(key);
    } else if (step.kind === "replace" || step.kind === "replace_text" || step.kind === "replace_all") {
      const shapes = text.get(slide) ?? new Set<number>();
      text.set(slide, shapes.add(step.shape));
    } else if (step.kind === "command") {
      if (!outcome.created?.length && step.target.slide !== null) full.add(step.target.slide);
    } else if (step.kind !== "delete_slide") {
      full.add(slide);
    }
  });

  const view = renderQuireAiSlidesView(after, identity, { only: full, header });
  const checked = new Set([...full, ...text.keys(), ...animated]);
  const deleted = before.slides.length + [...full].filter(key => !existing.has(key)).length > after.slides.length;
  const lines = [view.text];
  if (document && (checked.size || deleted)) lines.push(...packageNotes(document, checked));
  if (view.next) lines.push(`More updated slides: document_read from="${view.next}".`);
  const motion: string[] = [];
  after.slides.forEach((slide, index) => {
    if (full.has(slide.key)) return;
    const changed = text.get(slide.key);
    if (changed) {
      lines.push(`[${identity.slide(slide.key)}] Slide ${index + 1} (changed text)`);
      for (const shape of slide.shapes) {
        if (changed.has(shape.id)) lines.push(...renderShape(identity.shape(slide.key, shape.id), shape));
      }
      lines.push(...slideDiagnostics(slide, identity));
    }
    if (animated.has(slide.key)) motion.push(motionSummary(slide, identity));
  });
  if (motion.length) lines.push("Animation (document_read for individual steps):", ...motion);
  return lines.join("\n");
}
