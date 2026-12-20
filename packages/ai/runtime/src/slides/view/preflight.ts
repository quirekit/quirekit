import type { QuireAiSlidesDocument, QuireAiSlidesSnapshot } from "../types";
import { createRhythmReader } from "./design";
import { slideDiagnostics, type QuireAiSlidesIdentity, type QuireAiSlidesView, type QuireAiSlidesViewOptions } from "./view";

/**
 * @param document - Editor with an optional local package checker.
 * @param keys - Changed slides, or omit for full package validation.
 * @param summary - Whether to report coverage on a clean file.
 * @returns Bounded package diagnostics. A failed check must not turn a committed edit into a retry.
 */
export function packageNotes(document: QuireAiSlidesDocument, keys?: ReadonlySet<string>, summary = false): string[] {
  if (!document.packageIssues) return summary ? ["PPTX checks unavailable."] : [];
  try {
    const issues = document.packageIssues(keys);
    if (!issues.length) return summary ? [`PPTX ${keys ? "range" : "package"} checks: no issues found.`] : [];
    return [`PPTX checks: ${issues.length} issue(s).`, ...issues.slice(0, 6).map(issue =>
      `- ${issue.severity} ${issue.partName ?? ""} ${issue.message}`.slice(0, 300))];
  } catch {
    return ["PPTX checks incomplete. Do not assume file integrity."];
  }
}

/**
 * Review the current result independently of earlier edits. Return only exceptions, with page ids
 * for deeper reads or optional pictures. Pagination never silently drops an unchecked page.
 * @param document - Host that checks the actual package.
 * @param snapshot - Settled, current deck.
 * @param identity - Conversation ids.
 * @param options - Requested range.
 * @returns Scope, local checks and actionable exceptions, without resending the document.
 */
export function renderSlideReview(document: QuireAiSlidesDocument, snapshot: QuireAiSlidesSnapshot,
  identity: QuireAiSlidesIdentity, options: QuireAiSlidesViewOptions): QuireAiSlidesView {
  const { slides } = snapshot;
  const first = options.from === undefined ? 0 : slides.findIndex(slide => identity.slide(slide.key) === options.from);
  if (first < 0) throw new RangeError(`Slide ${options.from} no longer exists.`);
  const rhythm = createRhythmReader(snapshot);
  const lines: string[] = [], keys = new Set<string>();
  let measured = 0, length = 0;
  for (let index = first; index < slides.length && keys.size < (options.limit ?? 60); index++) {
    const slide = slides[index]!;
    if (length > 12000) break;
    keys.add(slide.key);
    if (slide.problems !== undefined) measured++;
    const notes = slideDiagnostics(slide, identity, rhythm(index));
    const images = slide.shapes.filter(shape => shape.failed || shape.pending);
    for (const shape of images) notes.push(`  [${identity.shape(slide.key, shape.id)}] image ${shape.failed ? "failed" : "pending"}`);
    if (!notes.length) continue;
    const page = [`[${identity.slide(slide.key)}] Slide ${index + 1}`, ...notes].join("\n");
    lines.push(page);
    length += page.length;
  }
  const listed = keys.size, next = slides[first + listed];
  const coverage = measured ? `layout measured on ${measured}/${listed}` : "layout unmeasured";
  const report = [`Reviewed ${listed} slide(s), ${coverage}. Pictures not inspected.`,
    ...packageNotes(document, listed === slides.length ? undefined : keys, true), ...lines];
  return { text: report.join("\n"), total: slides.length, listed, ...(next ? { next: identity.slide(next.key) } : {}) };
}
