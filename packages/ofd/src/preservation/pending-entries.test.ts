import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { openOFDSource } from "./index";
import { namespace, sourceFixture } from "./test-support/fixture";

describe("OFDSourceDocument.pendingEntryPaths", () => {
  it("is empty for the opened revision and names the page an object edit rewrites", () => {
    const source = openOFDSource(sourceFixture());
    expect(source.pendingEntryPaths()).toEqual([]);
    const object = source.objects[0]!;
    const next = source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: object.boundary.x + 1 } }]);
    expect(next.pendingEntryPaths()).toEqual([object.pagePath]);
    // Every listed entry is one the save actually rewrites.
    const before = unzipSync(source.save()), after = unzipSync(next.save());
    const rewritten = Object.keys(after).filter(path => strFromU8(after[path]!) !== strFromU8(before[path] ?? new Uint8Array()));
    expect([...next.pendingEntryPaths()].sort()).toEqual(rewritten.sort());
  });

  it("returns to empty when an edit is reverted, and lists structural entries such as the main entry", () => {
    const source = openOFDSource(sourceFixture()), object = source.objects[0]!;
    const moved = source.withBoundaries([{ key: object.key, boundary: { ...object.boundary, x: object.boundary.x + 1 } }]);
    expect(moved.withBoundaries([{ key: object.key, boundary: object.boundary }]).pendingEntryPaths()).toEqual([]);
    const archived = openOFDSource(sourceFixture({ "OFD.xml":
      `<o:OFD xmlns:o="${namespace}" Version="1.0" DocType="OFD-A"><o:DocBody><o:DocRoot>/Doc/Document.xml</o:DocRoot></o:DocBody></o:OFD>` }));
    expect(archived.releaseArchive().pendingEntryPaths()).toEqual(["OFD.xml"]);
    expect(archived.releaseArchive().planSave().changedEntries).toEqual(["OFD.xml"]);
  });
});
