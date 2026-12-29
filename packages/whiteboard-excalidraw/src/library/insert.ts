import { CaptureUpdateAction, getCommonBounds, viewportCoordsToSceneCoords } from "@excalidraw/excalidraw";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { copyShapes } from "./copy";

/**
 * @param api - Native scene with the current camera and history.
 * @param elements - Immutable template or library item.
 */
export function insertShapes(api: ExcalidrawImperativeAPI, elements: readonly ExcalidrawElement[]): void {
  const state = api.getAppState();
  if (state.viewModeEnabled || !elements.length) return;
  const { offsetLeft, offsetTop, width, height } = state;
  // Place the copy in scene coordinates. On a narrow screen the panel closes immediately after insertion.
  const center = viewportCoordsToSceneCoords({
    clientX: offsetLeft + width / 2, clientY: offsetTop + height / 2
  }, state);
  const [left, top, right, bottom] = getCommonBounds(elements);
  const placed = copyShapes(elements, center.x - (left + right) / 2, center.y - (top + bottom) / 2);
  const selected = placed.filter(element => !element.frameId && !(element.type === "text" && element.containerId));
  api.setActiveTool({ type: "selection" });
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), ...placed],
    appState: { selectedElementIds: Object.fromEntries(selected.map(item => [item.id, true])), selectedGroupIds: {},
      editingGroupId: null, openSidebar: null },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY
  });
}
