import { expect, it } from "vitest";
import { createWhiteboardDocument } from "../document";
import { baseElement } from "./elements";
import { editWhiteboardScene } from "./prepare";

it("keeps sticky note parts together across edits and never treats an unrelated strip as a note", () => {
  const before = createWhiteboardDocument("test").scene;
  const scene = editWhiteboardScene(before, { nodes: [{ id: "a", label: "Sticky", noteStyle: "tape" }] });
  expect(scene.elements).toHaveLength(3);
  const moved = editWhiteboardScene(scene, { nodes: [{ id: "a", x: 200, width: 424 }] });
  expect(moved.elements[2]).toMatchObject({ x: 344, width: 138 });
  const window = editWhiteboardScene(moved, { nodes: [{ id: "a", noteStyle: "window" }] });
  expect(window.elements).toHaveLength(2);
  expect(window.elements[0]?.customData).toMatchObject({ noteStyle: "window" });
  expect(editWhiteboardScene(moved, { remove: ["a"] }).elements).toHaveLength(0);
  expect(before.elements).toHaveLength(0);
});

it("moves website, freehand and image objects without replacing their payload or editing a locked item", () => {
  const scene = {
    ...createWhiteboardDocument("test").scene,
    files: { pic: { id: "pic", dataURL: "data:image/png;base64,AAAA" } },
    elements: [
      { ...baseElement("site", "embeddable"), link: "https://example.org/private" },
      {
        ...baseElement("ink", "freedraw"),
        points: [
          [0, 0],
          [17, 31]
        ]
      },
      { ...baseElement("photo", "image"), fileId: "pic" },
      { ...baseElement("lock", "rectangle"), locked: true }
    ]
  };
  const edited = editWhiteboardScene(scene, {
    objects: [
      { id: "site", x: 52 },
      { id: "ink", y: 98 },
      { id: "photo", width: 240 }
    ]
  });
  expect(edited.elements[0]).toMatchObject({ x: 52, link: "https://example.org/private" });
  expect(edited.elements[1]).toMatchObject({
    y: 98,
    points: [
      [0, 0],
      [17, 31]
    ]
  });
  expect(edited.elements[2]).toMatchObject({ width: 240 });
  expect(() => editWhiteboardScene(scene, { remove: ["lock"] })).toThrow();
  expect(() => editWhiteboardScene(scene, { objects: [{ id: "absent", width: 300 }] })).toThrow();
});
