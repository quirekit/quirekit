import { WorkbookError } from "../../../model/error";
import type { WorkbookChart } from "../../chart/types";
import type { WorkbookFloatingShape } from "../../shape/types";
import { orderWorkbookDrawings } from "../stack";
import type { WorkbookFloatingPicture, WorkbookLayeredDrawing } from "../types";
import { workbookDrawingRootGroup } from "./path";
import type { WorkbookDrawingLayer } from "./types";

/** @param stack - One worksheet's canonical flat paint order.
 * @returns Top-level layers, grouping consecutive members of each root group. */
export function workbookDrawingLayers(stack: readonly WorkbookLayeredDrawing[]): readonly WorkbookDrawingLayer[] {
  const layers: (Omit<WorkbookDrawingLayer, "members"> & { members: WorkbookLayeredDrawing[] })[] = [];
  for (const drawing of stack) {
    const group = workbookDrawingRootGroup(drawing);
    const prior = layers.at(-1);
    if (group && prior?.id === group.id) prior.members.push(drawing);
    else layers.push({ id: group?.id ?? drawing.value.id, ...(group && { group }), members: [drawing] });
  }
  return layers;
}

/** @param layers - Canonical stack of top-level objects. @param ids - Group or member IDs.
 * @returns Selected layers in stack order. Every requested identity must belong to a live layer. */
export function selectWorkbookDrawingLayers(layers: readonly WorkbookDrawingLayer[], ids: readonly string[]): readonly WorkbookDrawingLayer[] {
  const requested = new Set(ids.map(id => id.toLowerCase()));
  if (requested.size !== ids.length) throw invalidSelection();
  const selected = layers.filter(layer => {
    let match = requested.delete(layer.id);
    for (const member of layer.members) if (requested.delete(member.value.id)) match = true;
    return match;
  });
  if (requested.size) throw invalidSelection();
  return selected;
}

/** @returns An error for unknown or duplicate selection IDs. */
function invalidSelection(): WorkbookError {
  return new WorkbookError("invalid-input", "请选择互不重复的可编辑绘图对象。");
}

/** @param charts - Live chart layers. @param pictures - Live floating pictures. @param shapes - Live shapes and connections.
 * Checks ownership and adjacency at every depth before a drawing revision can be published. */
export function assertWorkbookDrawingGroups(charts: readonly WorkbookChart[], pictures: readonly WorkbookFloatingPicture[],
  shapes: readonly WorkbookFloatingShape[]): void {
  if (!pictures.some(drawing => drawing.groupPath) && !shapes.some(drawing => drawing.groupPath)) return;
  const stack = orderWorkbookDrawings(charts, pictures, shapes);
  const leaves = new Set(stack.map(({ value }) => value.id));
  const owners = new Map<string, { sheetId: string; parent: string | undefined; name: string; index: number }>();
  const positions = new Map<string, number>();
  for (const drawing of stack) {
    const { sheetId } = drawing.value.anchor;
    const index = positions.get(sheetId) ?? 0;
    positions.set(sheetId, index + 1);
    if (drawing.kind === "chart") continue;
    let parent: string | undefined;
    for (const { id, name } of drawing.value.groupPath ?? []) {
      const owner = owners.get(id);
      if (leaves.has(id) || owner && (owner.sheetId !== sheetId || owner.parent !== parent || owner.name !== name || owner.index + 1 !== index)) {
        throw new WorkbookError("invalid-input", "绘图组合的成员必须在同一工作表及父组内连续叠放。");
      }
      owners.set(id, { sheetId, parent, name, index });
      parent = id;
    }
  }
}
