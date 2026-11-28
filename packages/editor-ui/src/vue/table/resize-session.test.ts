import { afterEach, expect, it, vi } from "vitest";
import type { QuireMountedTableChromeFragment } from "@quirekit/core";
import { createEditorUITableResizeController } from "./resize-session";

/** Pointer-capture host with observable native ownership. */
class CaptureHost {
  /** Captured pointer identity. */ pointer: number | undefined;
  /** Native document listener surface. */ readonly ownerDocument = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
  /** @param id - Pointer to capture. */ setPointerCapture(id: number): void { this.pointer = id; }
  /** @param id - Pointer to inspect. @returns Whether owned. */ hasPointerCapture(id: number): boolean { return this.pointer === id; }
  /** @param id - Pointer to release. */ releasePointerCapture(id: number): void { if (this.pointer === id) this.pointer = undefined; }
}
afterEach(() => vi.unstubAllGlobals());
/** @returns A 2× zoom table fragment, with client/scroll coordinates distinct from source width. */
function fixture() {
  vi.stubGlobal("HTMLElement", CaptureHost);
  const element = new CaptureHost();
  const rect = { left: 20, right: 420, top: 10, bottom: 110 };
  const anchor = { id: "column", kind: "resize-column" as const, rect: { ...rect, left: 220, right: 220 }, columnIndex: 0, tablePos: 0, semanticCellIds: [] };
  const fragment = { tableRect: rect, columns: [{ ...anchor, rect: { ...rect, right: 220 } }], rows: [] } as unknown as QuireMountedTableChromeFragment;
  const sizing = { width: 200, columnWidths: [100, 100], rowHeights: [50], cellMinimumHeights: [] };
  /** @param x - Physical pointer x. @returns Captured event. */
  const event = (x: number) => ({ pointerId: 7, clientX: x, clientY: 10, currentTarget: element }) as unknown as PointerEvent;
  return { element, anchor, fragment, sizing, event };
}

it("uses the same source-model constraint for the preview and the final pointerup coordinate", () => {
  const { element, anchor, fragment, sizing, event } = fixture(), controller = createEditorUITableResizeController();
  controller.start(event(220), anchor, fragment, sizing, request => Math.min(120, Math.max(80, request.size)));
  controller.update(event(500));
  expect(controller.preview.value).toMatchObject({ size: 120, delta: 40, position: 260 });
  expect(controller.finish(event(200))).toEqual({ axis: "column", index: 0, size: 90 });
  expect(controller.preview.value).toBeNull(); expect(element.pointer).toBeUndefined();
});

it("does not commit stationary gestures and releases cancelled or invalid ownership", () => {
  const { element, anchor, fragment, sizing, event } = fixture(), controller = createEditorUITableResizeController();
  controller.start(event(220), anchor, fragment, sizing);
  expect(controller.finish(event(220))).toBeNull();
  controller.start(event(220), anchor, fragment, sizing);
  controller.update(event(240)); controller.cancel(event(240));
  expect(controller.finish(event(240))).toBeNull(); expect(element.pointer).toBeUndefined();
  controller.start(event(220), anchor, fragment, sizing, () => NaN);
  expect(controller.preview.value).toBeNull(); expect(element.pointer).toBeUndefined();
});
