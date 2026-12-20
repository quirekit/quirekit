import type { QuireAiSlidesDocument, QuireAiSlidesSlide } from "../types";
import { renderQuireAiSlidesView, type QuireAiSlidesIdentity } from "./view";

/** Match the default page size of an explicit read. */
const indexLimit = 60;

/**
 * Supplies a short label for navigation. A text preview is only a hint, never a block target.
 * @param slide - Slide whose objects are not included in this request.
 * @returns One line, independent of the length of its text or speaker notes.
 */
function preview(slide: QuireAiSlidesSlide): string {
  const title = slide.shapes.find(shape => (shape.placeholder === "title" || shape.placeholder === "ctrTitle") && shape.text.trim());
  const text = title?.text ?? slide.shapes.find(shape => shape.text.trim())?.text ?? "";
  const sample = Array.from(text.slice(0, 160).replace(/\s+/gu, " ").trim());
  return sample.length > 48 ? `${sample.slice(0, 48).join("")}…` : sample.join("");
}

/**
 * Puts the current slide in the request even when it falls outside the index. Additional pages
 * stay addressable by id without replaying their objects, notes and diagnostics on every follow-up.
 * @param document - Live deck and selection at capture.
 * @param identity - Persistent id table, shared by reads, edits and follow-ups.
 * @returns The captured deck and selection for one user message.
 */
export function describeSlidesRequest(document: QuireAiSlidesDocument, identity: QuireAiSlidesIdentity): string {
  const snapshot = document.read();
  const { slide, shapes } = document.selection();
  const pages = snapshot.slides;
  // Reserve existing ids in deck order before any focus, template reference or same-call addition.
  for (const page of pages) identity.slide(page.key);
  const active = pages.find(page => page.key === slide);
  const focus = active ?? pages[0];
  const compact = pages.length > 3 || (active !== undefined && shapes.length > 0);
  const only = compact && focus ? new Set([focus.key]) : undefined;
  const deck = renderQuireAiSlidesView(snapshot, identity, { only });
  const lines = ["<document>", deck.text];
  if (only && pages.length > 1) {
    lines.push("Other slides (index only; read the relevant slides before editing their contents):");
    for (const [index, page] of pages.slice(0, indexLimit).entries()) {
      if (only.has(page.key)) continue;
      lines.push(`[${identity.slide(page.key)}] Slide ${index + 1}${page.hidden ? " hidden" : ""}: ${preview(page)}`);
    }
    const next = pages[indexLimit];
    if (next) lines.push(`For slides after ${indexLimit}, use document_read from="${identity.slide(next.key)}".`);
  }
  const current = active ? identity.slide(active.key) : "none";
  const selected = active && shapes.length ? shapes.map(shape => identity.shape(active.key, shape)).join(", ") : "none";
  lines.push("</document>", "<selection>", `current slide: ${current}`, `selected shapes: ${selected}`, "</selection>");
  return lines.join("\n");
}
