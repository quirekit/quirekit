import { v4 as uuidv4 } from "uuid";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { relocateWorkbookDrawingAnchor, workbookDrawingAnchorRange } from "../../../presentation/drawing/anchor";
import type { WorkbookDrawingAnchor } from "../../../presentation/types";
import type { WorkbookDrawingAction, WorkbookDrawingChange, WorkbookDrawingKind, WorkbookPlacedDrawing } from "../../../presentation/drawing/types";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../../structure/types";
import type { WorkbookDraftSource } from "../../types";

/** @param source - Published object identities and authorization. @param checkSheet - Worksheet check in draft coordinates.
 * @param scopes - Exact old and new regions recorded with each edit. @param nextOrder - Allocation above current drawings.
 * @param originals - Published objects of this type. @param kind - Definition validation and patch application.
 * @returns Isolated planner for placed object edits and worksheet changes. */
export function createWorkbookDrawingDraft<Definition extends WorkbookPlacedDrawing, Patch extends { readonly anchor?: WorkbookDrawingAnchor | undefined }>(
  source: Pick<WorkbookDraftSource, "authorize" | "hasDrawingId">, checkSheet: (id: string) => string, scopes: WorkbookRange[],
  nextOrder: () => number, originals: readonly Definition[], kind: WorkbookDrawingKind<Definition> & { merge: (before: Definition, patch: Patch) => Definition }) {
  let draft: Map<string, Definition> | undefined;
  const written = new Set<string>();

  /** @returns Values at the draft revision, without allocating a map for an unrelated operation. */
  function values(): Iterable<Definition> { return draft?.values() ?? originals; }

  /** @param drawing - Current placed object. @returns Occupied cells in the authored layout. */
  function footprint(drawing: Definition): WorkbookRange {
    return kind.footprint?.(drawing) ?? workbookDrawingAnchorRange(drawing.anchor);
  }

  /** @param before - Shape or picture at the current step. @param after - Next state.
   * @param priorFrame - Extra effective bounds if a bound drawing was reprojected from its saved anchor. */
  function stage(before: Definition | null, after: Definition | null, priorFrame?: WorkbookDrawingAnchor): void {
    if (JSON.stringify(before) === JSON.stringify(after)) return;
    if (after) checkSheet(after.anchor.sheetId);
    const targets = [before, after].flatMap(drawing => drawing ? [footprint(drawing)] : []);
    if (priorFrame) targets.push(workbookDrawingAnchorRange(priorFrame));
    source.authorize(targets);
    scopes.push(...targets);
    const id = (before ?? after)!.id;
    const current = draft ??= new Map(originals.map(drawing => [drawing.id, drawing]));
    if (after) current.set(id, after);
    else current.delete(id);
    written.add(id);
  }

  /** @param id - Canonical object identity. @returns The staged object when live. */
  function get(id: string): Definition | undefined {
    return draft ? draft.get(id) : originals.find(drawing => drawing.id === id);
  }

  /** @param input - New drawing with assigned paint order. */
  function insert(input: Definition): void {
    const drawing = kind.copy(input);
    if ((draft?.size ?? originals.length) >= kind.limit) throw new WorkbookError("resource-limit", `This workbook is at the ${kind.name} limit.`);
    if (source.hasDrawingId(drawing.id) || written.has(drawing.id)) {
      throw new WorkbookError("operation-conflict", "This drawing ID has already been used.");
    }
    stage(null, drawing);
  }

  return {
    /** @returns Objects of this type currently in the draft. */
    get size() { return draft?.size ?? originals.length; },
    values,
    get,
    /** @param sheetId - Worksheet targeted by the command. @param action - Concrete object mutation.
     * @param place - Optional placement resolution in the current drawing draft.
     * @param priorFrame - Effective old geometry for the authorization footprint. */
    edit(sheetId: string, action: WorkbookDrawingAction<Definition, Patch>,
      place?: (value: Definition) => Definition, priorFrame?: WorkbookDrawingAnchor): void {
      if (action.kind === "create") {
        if (action.value.anchor.sheetId !== sheetId) throw new WorkbookError("invalid-input", "Target the drawing's owning worksheet.");
        const created = { ...action.value, order: nextOrder() } as Definition;
        insert(place ? place(created) : created);
        return;
      }
      const id = action.id.toLowerCase();
      const before = get(id);
      if (!before || before.anchor.sheetId !== sheetId || action.kind === "update" && action.patch.anchor && action.patch.anchor.sheetId !== sheetId) {
        throw new WorkbookError("invalid-input", `The target worksheet does not contain that editable ${kind.name}.`);
      }
      const after = action.kind === "delete" ? null : kind.merge(before, action.patch);
      stage(before, after && kind.copy(place ? place(after) : after), priorFrame);
    },
    /** @param before - Existing drawing. @param after - Derived successor. @param priorFrame - Previously displayed placement. */
    replace(before: Definition, after: Definition, priorFrame?: WorkbookDrawingAnchor): void {
      stage(before, kind.copy(after), priorFrame);
    },
    /** @param edit - Axis change in draft coordinates. */
    relocate(edit: WorkbookAxisSplice | WorkbookAxisMove): void {
      for (const drawing of values()) {
        if (drawing.anchor.sheetId !== edit.sheetId) continue;
        const anchor = kind.relocate?.(drawing, edit) ?? relocateWorkbookDrawingAnchor(drawing.anchor, edit);
        if (anchor !== drawing.anchor) stage(drawing, kind.copy({ ...drawing, anchor }));
      }
    },
    /** @param scope - Movement footprint. @param action - User-facing name of the structural operation. */
    assertShiftAllowed(scope: WorkbookRange, action = "局部插删"): void {
      for (const drawing of values()) {
        if (workbookRangesOverlap(footprint(drawing), scope)) {
          throw new WorkbookError("command-unavailable", `${action}涉及绘图对象位置，请调整选区。`);
        }
      }
    },
    /** @param sourceId - Copied worksheet. @param sheetId - Worksheet receiving independent drawing identities.
     * @param remap - Optional relationship rewrite after allocating all objects of this kind. */
    duplicate(sourceId: string, sheetId: string, remap?: (value: Definition, ids: ReadonlyMap<string, string>) => Definition): void {
      const items = [...values()].filter(drawing => drawing.anchor.sheetId === sourceId);
      const ids = new Map(items.map(drawing => [drawing.id, uuidv4()]));
      for (const drawing of items) {
        const clone = { ...drawing, id: ids.get(drawing.id)!, anchor: { ...drawing.anchor, sheetId } };
        insert(remap ? remap(clone, ids) : clone);
      }
    },
    /** @param sheetId - Deleted worksheet. */
    deleteWorksheet(sheetId: string): void {
      for (const drawing of values()) if (drawing.anchor.sheetId === sheetId) stage(drawing, null);
    },
    /** @returns Exact changes used by publication and undo. */
    changes(): readonly WorkbookDrawingChange<Definition>[] {
      if (!draft) return [];
      const current = draft, beforeById = new Map(originals.map(drawing => [drawing.id, drawing]));
      return Object.freeze([...written].flatMap(id => {
        const before = beforeById.get(id) ?? null, after = current.get(id) ?? null;
        return JSON.stringify(before) === JSON.stringify(after) ? [] : [Object.freeze({ id, before, after })];
      }));
    }
  };
}
