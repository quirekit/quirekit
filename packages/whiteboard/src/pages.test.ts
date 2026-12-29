import { expect, it } from "vitest";
import { createWhiteboardDocument, parseWhiteboard, serializeWhiteboard } from "./document";
import { editWhiteboardScene } from "./diagram/prepare";
import { joinWhiteboardPages, whiteboardPages } from "./pages";
import { readWhiteboardScene } from "./validation";

const legacy = createWhiteboardDocument("old");
const cover = editWhiteboardScene(legacy.scene, { nodes: [{ id: "shared", label: "旧封面" }] });
const second = editWhiteboardScene(legacy.scene, { nodes: [{ id: "shared", label: "下一页" }] });
const pages = [
  { id: "one", title: "封面", scene: cover },
  { id: "two", title: "章节", scene: second }
];

it("leaves legacy source identical and preserves independent pages in the document envelope", () => {
  expect(joinWhiteboardPages(whiteboardPages(cover))).toEqual(cover);
  const scene = joinWhiteboardPages(pages);
  const roundtrip = parseWhiteboard(serializeWhiteboard({ ...legacy, scene }));
  expect(whiteboardPages(roundtrip.scene)).toEqual(pages);
  expect(whiteboardPages(editWhiteboardScene(scene, { nodes: [{ id: "shared", label: "新封面" }] }))[1]).toEqual(pages[1]);
  expect(roundtrip.scene.elements).toEqual(cover.elements);
});
it("rejects malformed, duplicate and unsafe non-cover pages", () => {
  const full = joinWhiteboardPages(pages);
  for (const extra of [
    { id: "one", title: "", scene: second },
    { id: "two", title: "", scene: full },
    { id: "two", title: "", scene: { ...second, elements: [{ ...second.elements[0], type: "embeddable", link: "javascript:1" }] } }
  ]) {
    expect(() => readWhiteboardScene({ ...full, quirekitPages: { ...full.quirekitPages, rest: [extra] } })).toThrow();
  }
});
