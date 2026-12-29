import { v4 as uuid } from "uuid";
import { whiteboardRecord, type WhiteboardJson } from "@quirekit/whiteboard";
import type { Board } from "../session";
import type { Item, Point } from "../model/types";
import { validated } from "../model/scene";

/** @param board - Target instance. @param name - Registered producer. @param start - Scene origin.
 * @param end - Final scene point. @param data - Portable source. @param id - Stable identity across pointer samples.
 * @returns Native projection with a versioned editable payload. */
export function projectElement(
  board: Board,
  name: string,
  start: Point,
  end: Point,
  data: WhiteboardJson = null,
  id = uuid()
): Item {
  const spec = board.registry.addElements.get(name);
  if (!spec || (spec.validate && !spec.validate(data))) throw new Error("invalid element: " + name);
  const item = spec.create(structuredClone({ start, end, data }));
  const projected = {
    ...item,
    id,
    customData: {
      ...(whiteboardRecord(item.customData) ? item.customData : {}),
      quirekitExtension: { name, version: spec.version, data }
    }
  };
  // Validate only the new carrier during drag. The normal commit checks the whole document budget.
  const single = validated({
    type: "excalidraw",
    source: "quirekit",
    version: 2,
    appState: {},
    files: {},
    elements: [structuredClone(projected)]
  });
  return single.elements[0]!;
}
