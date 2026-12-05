import { v4 as uuidv4, validate as validateUuid } from "uuid";
import { WorkbookError } from "../../../model/error";
import { workbookImageAltLimit } from "../../image/asset";
import type { WorkbookEditableDrawing, WorkbookPlacedDrawing } from "../types";
import type { WorkbookDrawingGroupRef } from "./types";

/** Maximum supported depth of the editable native drawing tree. */
export const maximumWorkbookDrawingGroupDepth = 16;

/** @param path - Ancestors from the outermost group down. @returns Validated immutable ancestry. */
export function copyWorkbookDrawingGroupPath(path: readonly WorkbookDrawingGroupRef[] | undefined): readonly WorkbookDrawingGroupRef[] | undefined {
  if (path === undefined) return;
  if (!Array.isArray(path) || path.length > maximumWorkbookDrawingGroupDepth) {
    throw new WorkbookError("invalid-input", "绘图组合的嵌套层数无效。");
  }
  const identities = new Set<string>();
  const copy = path.map((group: WorkbookDrawingGroupRef) => {
    if (!group || !validateUuid(group.id) || typeof group.name !== "string" || group.name.length > workbookImageAltLimit
      || /[\u0000-\u001F\uFFFE\uFFFF]/u.test(group.name)) {
      throw new WorkbookError("invalid-input", "绘图组合需要有效的标识和名称。");
    }
    const id = group.id.toLowerCase();
    if (identities.has(id)) throw new WorkbookError("invalid-input", "绘图组合不能包含自身。");
    identities.add(id);
    return Object.freeze({ id, name: group.name });
  });
  return copy.length ? Object.freeze(copy) : undefined;
}

/** @param drawing - Ordered drawing entry. @returns Its outermost group, when eligible. */
export function workbookDrawingRootGroup(drawing: WorkbookEditableDrawing): WorkbookDrawingGroupRef | undefined {
  return drawing.kind === "chart" ? undefined : drawing.value.groupPath?.[0];
}

/** @param ids - One allocation map shared by all copied members.
 * @returns A function that remaps each ancestor to the identity in the copy. */
export function createWorkbookDrawingGroupCopy(ids = new Map<string, string>()) {
  /** @param drawing - A cloned drawing that still contains its original ancestry. @returns The drawing with independent group IDs. */
  return function copy<Drawing extends WorkbookPlacedDrawing>(drawing: Drawing): Drawing {
    if (!drawing.groupPath) return drawing;
    const groupPath = drawing.groupPath.map(group => {
      const id = ids.get(group.id) ?? uuidv4();
      ids.set(group.id, id);
      return { ...group, id };
    });
    return { ...drawing, groupPath };
  };
}
