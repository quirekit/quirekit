import { validate as validateUuid } from "uuid";
import { WorkbookError } from "../../model/error";
import type { WorkbookSnapshot } from "../../model/types";
import { assertWorkbookShapeConnectionGraph } from "../shape/connections";
import { copyWorkbookFloatingShape, maximumWorkbookShapes } from "../shape/model";
import { copyWorkbookFloatingPicture, maximumWorkbookPictures } from "./picture";
import type { WorkbookDrawingChange, WorkbookDrawingKind, WorkbookPlacedDrawing } from "./types";

/** @param kind - Object validation rules. @param owners - Worksheet directory for this revision.
 * @param originals - Live definitions. @param retired - Reserved IDs of deleted objects. @returns One reversible object collection. */
function createDrawingCollection<Definition extends WorkbookPlacedDrawing>(kind: WorkbookDrawingKind<Definition>, owners: ReadonlySet<string>,
  originals: readonly Definition[] = [], retired: readonly string[] = []) {
  const reserved = new Set<string>();
  for (const id of retired) {
    if (!validateUuid(id)) throw new WorkbookError("invalid-input", "A retired drawing identity must be a UUID.");
    reserved.add(id.toLowerCase());
  }
  const drawings = new Map<string, Definition>();
  if (originals.length > kind.limit) throw new WorkbookError("resource-limit", `The workbook contains too many ${kind.name}s.`);
  for (const item of originals) {
    const drawing = kind.copy(item);
    if (!owners.has(drawing.anchor.sheetId) || reserved.has(drawing.id)) {
      throw new WorkbookError("invalid-input", `A ${kind.name} has a repeated identity or a missing worksheet.`);
    }
    reserved.add(drawing.id);
    drawings.set(drawing.id, drawing);
  }

  /** @returns Drawing order with deterministic ties. */
  function list(): readonly Definition[] {
    return Object.freeze([...drawings.values()].sort((left, right) => left.order - right.order || left.id.localeCompare(right.id)));
  }

  let current = list();
  return {
    /** @returns Drawings in paint order. */
    list: () => current,
    /** @param id - Candidate object ID. @returns Whether this workbook has already claimed it. */
    has: (id: string) => reserved.has(id),
    /** @param changes - Confirmed canonical changes on the expected revision. */
    apply(changes: readonly WorkbookDrawingChange<Definition>[]): void {
      for (const { id, after } of changes) {
        reserved.add(id);
        if (after) drawings.set(id, kind.copy(after));
        else drawings.delete(id);
      }
      current = list();
    },
    /** @returns Identifiers held by history but absent from the current revision. */
    retired: () => [...reserved].filter(id => !drawings.has(id))
  };
}

/** @param initial - Portable workbook revision. @returns Live drawing objects and their retired identities. */
export function createWorkbookPlacedDrawingStores(initial: WorkbookSnapshot) {
  const owners = new Set(initial.sheets.map(({ id }) => id));
  const pictures = createDrawingCollection({ name: "picture", limit: maximumWorkbookPictures, copy: copyWorkbookFloatingPicture },
    owners, initial.pictures, initial.retiredPictureIds);
  const shapes = createDrawingCollection({ name: "shape", limit: maximumWorkbookShapes, copy: copyWorkbookFloatingShape },
    owners, initial.shapes, initial.retiredShapeIds);
  assertWorkbookShapeConnectionGraph(new Map(shapes.list().map(shape => [shape.id, shape])));
  return { pictures, shapes,
    /** @param snapshot - Committed worksheet state. @returns Snapshot with live and retired drawing identities. */
    checkpoint(snapshot: WorkbookSnapshot): WorkbookSnapshot {
      const retiredPictureIds = pictures.retired(), retiredShapeIds = shapes.retired();
      return { ...snapshot, ...(pictures.list().length && { pictures: pictures.list() }), ...(retiredPictureIds.length && { retiredPictureIds }),
        ...(shapes.list().length && { shapes: shapes.list() }), ...(retiredShapeIds.length && { retiredShapeIds }) };
    }
  };
}
