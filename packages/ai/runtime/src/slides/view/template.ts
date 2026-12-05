import type { QuireAiSlidesIdentity } from "./view";
import type { QuireAiSlidesTemplate, QuireAiSlidesTemplateSlot } from "../types";

/** @param slot - Slot. @returns It as the view lists it, such as `title ≤12` or `label (stays: 01)`. */
function slotText(slot: QuireAiSlidesTemplateSlot): string {
  if (slot.picture) return `${slot.key} (picture: describe it)`;
  return `${slot.key}${slot.limit === undefined ? "" : ` ≤${slot.limit}`}${slot.fixed === undefined ? "" : ` (stays "${slot.fixed}")`}`;
}

/**
 * @param template - Template the deck follows.
 * @returns What it offers and how to work with it, one line per page.
 */
export function templateLines(template: QuireAiSlidesTemplate): string[] {
  const lines = [`The user chose the template "${template.name}": every slide follows it, whatever other advice says about designing a look, directions, style cards or page backgrounds. Plan the storyline as usual, then match each point to the page that suits it, and vary the pages.`];
  if (template.pages === null) lines.push("The template's file is not available here: add slides by duplicating the deck's own slides and replacing their texts.");
  else {
    lines.push("Template pages (key: slots with the Chinese characters that fit, two Latin letters counting as one; repeated items go in items, beside fill, as in {page: \"…\", fill: {title: \"…\"}, items: [{title: \"…\"}, …]}):");
    for (const page of template.pages) {
      const items = page.items && `${page.items.least < page.items.count ? `${page.items.least}–` : ""}${page.items.count} items (${page.items.layout}) of ${page.items.slots.map(slotText).join(", ")}`;
      const area = page.area && `free area x ${page.area.x}, y ${page.area.y}, ${page.area.w}×${page.area.h} cm`;
      lines.push(`- ${page.key}${page.name === page.key ? "" : ` "${page.name}"`}: ${[page.slots.map(slotText).join(", "), items, area].filter(Boolean).join("; ")}`);
    }
  }
  if (template.notes?.length) lines.push(`Template rules: ${template.notes.join(" ")}`);
  return lines;
}

/**
 * @param template - Template the deck follows.
 * @param identity - Id table.
 * @returns A line naming the slides that still show example text, when there are any.
 */
export function templateSampleLines(template: QuireAiSlidesTemplate, identity: QuireAiSlidesIdentity): string[] {
  if (template.samples.length === 0) return [];
  return [`Template example text is still shown on ${template.samples.map(key => identity.slide(key)).join(", ")}: replace those slides or their texts before finishing.`];
}
