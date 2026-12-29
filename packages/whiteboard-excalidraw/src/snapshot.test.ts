import { expect, it, vi } from "vitest";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { captureScene, snapshotScene } from "./snapshot";

it("freezes source before a delayed preview and retains native element fields", async () => {
  const scene = { ...createWhiteboardDocument("test").scene, elements: [{ id: "shape", type: "rectangle", x: 0, y: 0, width: 80, height: 60, customData: { preserved: true } }] };
  const serialize = vi.fn(() => JSON.stringify(scene));
  const api = { getSceneElements: () => scene.elements, getAppState: () => scene.appState, getFiles: () => scene.files } as unknown as ExcalidrawImperativeAPI;
  const frozen = captureScene(api, serialize);
  let finish: (canvas: HTMLCanvasElement) => void = () => {};
  const render = vi.fn((_options: Parameters<typeof import("@excalidraw/excalidraw").exportToCanvas>[0]) => new Promise<HTMLCanvasElement>(resolve => { finish = resolve; }));
  const pending = snapshotScene(frozen, {} as Document, render);
  scene.elements[0]!.width = 160;
  finish({ width: 128, height: 108, toDataURL: () => "data:image/png;base64,AAAA" } as unknown as HTMLCanvasElement);
  const result = await pending;
  expect(result.scene.elements[0]).toMatchObject({ width: 80, customData: { preserved: true } });
  const options = render.mock.calls[0]![0];
  expect(options.exportPadding).toBe(24);
  expect(options.maxWidthOrHeight).toBeUndefined();
  expect(options.getDimensions!(720, 420)).toEqual({ width: 1440, height: 840, scale: 2 });
  expect(options.getDimensions!(300, 180)).toEqual({ width: 1440, height: 864, scale: 4.8 });
  expect(options.getDimensions!(8000, 4000)).toEqual({ width: 3072, height: 1536, scale: 0.384 });
  expect(serialize).toHaveBeenCalledTimes(1);
});

it("retains valid card URLs only in the source and saves a rejected address as an empty frame", async () => {
  const scene = { ...createWhiteboardDocument("web").scene, elements: ["https://docs.example.org/notes?key=private#part", "javascript:bad()"].map((link, i) =>
    ({ id: String(i), type: "embeddable", link, x: 24, y: i * 100, width: 140, height: 80 })) };
  const api = { getSceneElements: () => scene.elements, getAppState: () => scene.appState, getFiles: () => scene.files } as unknown as ExcalidrawImperativeAPI;
  const frozen = captureScene(api, () => JSON.stringify(scene));
  const render = vi.fn(async (_options: Parameters<typeof import("@excalidraw/excalidraw").exportToCanvas>[0]) =>
    ({ width: 240, height: 100, toDataURL: () => "data:image/png;base64,AAAA" } as unknown as HTMLCanvasElement));
  const result = await snapshotScene(frozen, {} as Document, render);
  expect(render.mock.calls[0]![0].elements).toMatchObject([{ link: "docs.example.org" }, { link: null }]);
  expect(result.scene.elements.map(element => element.link)).toEqual([scene.elements[0]!.link, null]);
  expect(scene.elements[1]!.link).toBe("javascript:bad()");
});
