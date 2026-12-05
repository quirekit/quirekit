import { describe, expect, it } from "vitest";
import { createQuireAiSlidesIdentity, renderQuireAiSlidesView } from "./view";
import type { QuireAiSlidesSnapshot, QuireAiSlidesTemplate } from "../types";

/** @param template - Template. @returns A deck of one slide on it. */
const deck = (template?: QuireAiSlidesTemplate): QuireAiSlidesSnapshot => ({ size: { width: 12_192_000, height: 6_858_000 }, slides: [{ key: "a", layout: null, hidden: false, notes: "", shapes: [] }], ...(template ? { template } : {}) });
/** @param template - Template. @returns The view of a deck on it. */
const view = (template?: QuireAiSlidesTemplate) => renderQuireAiSlidesView(deck(template), createQuireAiSlidesIdentity()).text;

describe("template in the deck view", () => {
  it("lists pages with their slots, items and free area", () => {
    const text = view({ name: "校徽模板", notes: ["校徽不动。"], samples: ["a"], pages: [{
      key: "content", kind: "content", name: "content", slots: [{ key: "title", limit: 12 }, { key: "picture", picture: true }],
      items: { least: 2, count: 4, layout: "row", slots: [{ key: "label", fixed: "01" }, { key: "text", limit: 40 }] }, area: { x: 2, y: 4, w: 30, h: 12 }
    }] });
    expect(text).toContain('chose the template "校徽模板"');
    expect(text).toContain('- content: title ≤12, picture (picture: describe it); 2–4 items (row) of label (stays "01"), text ≤40; free area x 2, y 4, 30×12 cm');
    expect(text).toContain("Template rules: 校徽不动。");
    expect(text).toMatch(/example text is still shown on s1/u);
  });

  it("falls back to the deck's own slides without the file, and says nothing without a template", () => {
    expect(view({ name: "x", samples: [], pages: null })).toContain("duplicating the deck's own slides");
    expect(view()).not.toContain("emplate");
  });
});
