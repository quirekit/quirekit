import { area, intersects, boxOf, scenePoint } from "../../model/geometry";
import { transform, centered } from "../../model/objects";
import { updateScene } from "../../model/scene";
import type { Board } from "../../session";
import type { Item } from "../../model/types";

/** @param board - Active page. @param items - Newly created diagram parts.
 * @returns True after one non-overlapping insertion and a fit to the new selection.
 */
export function placeDiagram(board: Board, items: Item[]): boolean {
  if (!items.length || board.readOnly) return false;
  let additions = centered(items, scenePoint(board.camera, board.midpoint));
  const box = area(additions),
    content = board.scene.elements.filter((e) => !e.isDeleted);
  if (content.some((e) => intersects(box, boxOf(e)))) {
    const bounds = area(content),
      delta = { x: bounds.x + bounds.width + 64 - box.x, y: bounds.y - box.y };
    additions = additions.map((item) => transform(item, delta));
  }
  board.choose("selection");
  board.commit(
    updateScene(board.scene, additions),
    additions.map((item) => item.id)
  );
  if (!board.selected.has(additions[0]!.id)) return false;
  board.fit(board.selection);
  return true;
}
