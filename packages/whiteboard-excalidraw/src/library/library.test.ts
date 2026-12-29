import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI, LibraryItems } from "@excalidraw/excalidraw/types";
import { expect, it, vi } from "vitest";
import { copyShapes } from "./copy";
import { selectionItem, validateItems } from "./items";
import { openLibrary } from "./storage";

const shape = { x: 10, y: 20, width: 45, height: 55, groupIds: ["pair"], frameId: "frame", link: undefined };
const elements = [
  { ...shape, type: "frame", id: "frame", frameId: null, groupIds: [] },
  { ...shape, type: "rectangle", id: "box", boundElements: [{ type: "text", id: "label" }, { type: "arrow", id: "external" }] },
  { ...shape, type: "text", id: "label", containerId: "box", text: "Doc" },
  { ...shape, type: "arrow", id: "connector", startBinding: { elementId: "box" }, endBinding: { elementId: "external" } }
] as unknown as ExcalidrawElement[];

it("remaps groups, frames, text and arrows on every insertion and drops external bindings", () => {
  const first = copyShapes(elements, 12, -3);
  const second = copyShapes(elements, 0, 0);
  expect(new Set([...first, ...second].map(item => item.id)).size).toBe(8);
  expect(first[1]).toMatchObject({ x: 22, y: 17, frameId: first[0]!.id, boundElements: [{ id: first[2]!.id, type: "text" }] });
  expect(first[2]).toMatchObject({ containerId: first[1]!.id, groupIds: first[1]!.groupIds });
  expect(first[3]).toMatchObject({ startBinding: { elementId: first[1]!.id }, endBinding: null });
  expect(first[1]!.groupIds).not.toEqual(second[1]!.groupIds);
  expect(elements[1]).toMatchObject({ id: "box", x: 10, y: 20, groupIds: ["pair"] });
});

it("keeps the selected rectangle's label, omits undefined native fields and rejects active content", () => {
  const selected = selectionItem({
    getAppState: () => ({ selectedElementIds: { box: true } }), getSceneElements: () => elements
  } as unknown as ExcalidrawImperativeAPI)!;
  const [item] = validateItems([selected]);
  expect(item!.elements.map(element => element.id)).toEqual(["box", "label"]);
  expect(item!.elements[0]).not.toHaveProperty("link");
  expect(() => validateItems([selected, selected])).toThrow();
  for (const type of ["iframe", "embeddable", "image"]) {
    expect(() => validateItems([{ ...selected, elements: [{ ...shape, type, id: "link" }] }] as unknown as LibraryItems)).toThrow();
  }
});

it("preserves corrupt or concurrently updated collections and permits an in-memory fallback", () => {
  let saved: string | null = null;
  const setItem = vi.fn((_key: string, data: string) => { saved = data; });
  const owner = { defaultView: { localStorage: { getItem: () => saved, setItem } } } as unknown as Document;
  const first = openLibrary(owner), concurrent = openLibrary(owner);
  expect(first.write([])).toBe(true);
  expect(concurrent.write([])).toBe(false);
  saved = "{";
  const bad = openLibrary(owner);
  expect(bad.temporary).toBe(true);
  expect(bad.write([])).toBe(false);
  expect(setItem).toHaveBeenCalledTimes(1);
  expect(openLibrary({} as Document).temporary).toBe(true);
});
