import { describe, expect, it } from "vitest";
import { validated } from "../model/scene";
import { readReference } from "./reference";

describe("whiteboard file identity", () => {
  it("keeps only the approved identity and exact locator", () => {
    const ref = { namespace: "studio", fileId: "draft-7", range: "报价!B2:C5", version: "r7" };
    expect(readReference({ ...ref, title: "private", credential: "temporary", preview: "blob:never" })).toEqual(ref);
    expect(readReference({ ...ref, fileId: "https://test.invalid/temp?sig=1" })).toBeUndefined();
    expect(readReference({ ...ref, fileId: "blob:ephemeral" })).toBeUndefined();
    expect(readReference({ ...ref, range: "https://test.invalid/" })).toBeUndefined();
    expect(readReference({ ...ref, version: "" })).toBeUndefined();
    expect(readReference({ namespace: "studio", fileId: "draft-7" })).toEqual({ namespace: "studio", fileId: "draft-7" });
  });

  it("drops transient fields from imported cards on every page without stripping unrelated extensions", () => {
    const ref = { namespace: "studio", fileId: "table" };
    const item = { type: "rectangle", id: "a", x: 0, y: 0, width: 100, height: 100 };
    const customData = { quirekitKind: "file", reference: { ...ref, token: "private" }, title: "private" };
    const page = {
      type: "excalidraw",
      version: 2,
      source: "test",
      appState: {},
      files: {},
      elements: [
        { ...item, customData },
        { ...item, id: "b", customData: { other: true } }
      ]
    };
    const pages = { version: 1, first: { id: "one", title: "" }, rest: [{ id: "two", title: "", scene: page }] };
    const saved = validated({ ...page, quirekitPages: pages });
    expect(JSON.stringify(saved)).not.toContain("private");
    expect(saved.elements[0]?.customData).toEqual({ quirekitKind: "file", reference: ref });
    expect(saved.quirekitPages?.rest[0]?.scene.elements[1]?.customData).toEqual({ other: true });
    expect(customData.title).toBe("private");
  });
});
