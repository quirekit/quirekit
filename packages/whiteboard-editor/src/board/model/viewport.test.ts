import { expect, it } from "vitest";
import { createItem } from "./objects";
import { fitCamera, resizeCamera } from "./viewport";
import { scenePoint } from "./geometry";

it("keeps a visible selection below the toolbar on rotation without overriding deliberate panning", () => {
  const camera = { x: 0, y: 0, k: 0.4 };
  const portrait = { x: 195, y: 340 },
    landscape = { x: 422, y: 116 };
  const note = createItem("note", { x: 350, y: 600 });
  const rotated = resizeCamera(camera, portrait, landscape, [note]);
  expect(rotated.k).toBe(camera.k);
  expect(rotated.y + note.y * rotated.k - 26).toBeGreaterThan(56);
  expect(rotated.y + (note.y + note.height) * rotated.k).toBeLessThan(232 - 56);
  const away = { ...camera, x: -600 };
  const result = resizeCamera(away, portrait, landscape, [note]);
  expect(scenePoint(result, landscape)).toEqual(scenePoint(away, portrait));
});

it("keeps both handles visible on a 320px phone when revealing a selection", () => {
  const note = { ...createItem("note", { x: 0, y: 0 }), width: 220, height: 170 };
  const camera = fitCamera([note], { x: 160, y: 203 }, false);
  expect(camera.y + note.y * camera.k - 31).toBeGreaterThan(112);
  // A single row frees the space previously taken by the page strip.
  expect(camera.k).toBeGreaterThan(1);
  expect(camera.y + (note.y + note.height) * camera.k + 5).toBeLessThan(406 - 60);
});

it("fits both handles temporarily, keeping the preferred zoom across intermediate split view sizes", () => {
  const note = { ...createItem("note", { x: 90, y: 230 }), width: 212, height: 170 };
  const portrait = { x: 195, y: 340 }, short = { x: 284, y: 91 };
  const camera = { x: -50, y: -40, k: 1.25 };
  const narrow = resizeCamera(camera, portrait, short, [note]);
  expect(narrow.k).toBeCloseTo((182 - 16 - 38) / 170);
  expect(narrow.x + note.x * narrow.k).toBeGreaterThan(172);
  expect(narrow.y + note.y * narrow.k - 31).toBeGreaterThan(8);
  expect(narrow.y + (note.y + note.height) * narrow.k + 5).toBeLessThan(182);
  const split = { x: 310, y: 113 };
  const wider = resizeCamera(narrow, short, split, [note]);
  expect(wider.k).toBeGreaterThan(narrow.k);
  expect(resizeCamera(wider, split, portrait, [note]).k).toBe(1.25);
  expect(resizeCamera(wider, split, portrait, []).k).toBe(wider.k);
});

it("leaves a deliberately cropped close-up alone during rotation", () => {
  const note = { ...createItem("note", { x: 0, y: 0 }), width: 220, height: 170 };
  const camera = { x: -245, y: 0, k: 4 };
  const from = { x: 195, y: 340 }, to = { x: 284, y: 90 };
  const result = resizeCamera(camera, from, to, [note]);
  expect(result.k).toBe(4);
  expect(scenePoint(result, to)).toEqual(scenePoint(camera, from));
});
