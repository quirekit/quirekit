import {
  createQuireListedMeasuredContainer,
  driveQuireMeasuredContainerPages,
  readQuireMeasuredItemList,
  type QuireMeasuredContainer,
  type QuireMeasuredContainerItem,
  type QuirePageGeometry
} from "@quirekit/layout/pagination";
import { describe, expect, it } from "vitest";
import { attachQuireMeasuredContainerNotes } from "./notes";
import type { QuireLayoutPaginationNote } from "./types";

/** Page geometry holding ten 10px lines. */
const pageGeometry: QuirePageGeometry = {
  pageRect: { x: 0, y: 0, width: 100, height: 110 },
  bodyRect: { x: 0, y: 0, width: 100, height: 105 }
};

/** @returns Two hundred 10px lines covering three document positions each. */
function lines(): QuireMeasuredContainerItem[] {
  return Array.from({ length: 200 }, (_, index) => ({
    id: `line-${index}`, range: { from: 1 + index * 3, to: 4 + index * 3 }, flowTop: index * 10, flowBottom: index * 10 + 10, height: 10, canSplit: false
  }));
}

const notes: readonly QuireLayoutPaginationNote[] = [
  { id: "n1", referencePosition: 17, height: 20 },
  { id: "n2", referencePosition: 18, height: 12, lines: [6, 12] },
  { id: "n3", referencePosition: 400, height: 30 },
  { id: "outside", referencePosition: 5000, height: 10 }
];

describe("notes attached to a container read through a list", () => {
  it("replaces the items that hold a reference and reads no other item", () => {
    const items = lines();
    const read = new Set<number>();
    let arrays = 0;
    const listed = createQuireListedMeasuredContainer({ id: "body", range: { from: 1, to: 601 } }, {
      length: items.length, at(index) { read.add(index); return items[index]; }
    }, () => { arrays += 1; });
    const plain: QuireMeasuredContainer = { id: "body", range: { from: 1, to: 601 }, items };

    const noted = attachQuireMeasuredContainerNotes(listed, notes);
    const list = readQuireMeasuredItemList(noted);
    expect(arrays).toBe(0);
    // Finding three references bisects the list; nothing else is read.
    expect(read.size).toBeLessThanOrEqual(3 * 9);
    expect(list.at(5)!.notes!.map(note => note.id)).toEqual(["n1", "n2"]);
    expect(list.at(5)).toBe(list.at(5));
    expect(list.at(6)).toBe(items[6]);

    // The same notes on the same items as the array path, and the same pages.
    const expected = attachQuireMeasuredContainerNotes(plain, notes);
    const pages = driveQuireMeasuredContainerPages({ container: noted, pageGeometry, noteSeparatorHeight: 4 }).fragments;
    expect(pages).toEqual(driveQuireMeasuredContainerPages({ container: expected, pageGeometry, noteSeparatorHeight: 4 }).fragments);
    expect(pages.some(page => (page.notes?.length ?? 0) > 0)).toBe(true);
    expect(arrays).toBe(0);
    expect(noted.items).toEqual(expected.items);
  });

  it("returns the container itself when no reference lies inside it", () => {
    const items = lines();
    const listed = createQuireListedMeasuredContainer({ id: "body", range: { from: 1, to: 601 } }, { length: items.length, at: index => items[index] });
    expect(attachQuireMeasuredContainerNotes(listed, [notes[3]!])).toBe(listed);
    expect(attachQuireMeasuredContainerNotes(listed, [])).toBe(listed);
  });
});
