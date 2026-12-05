import { v4 as uuidv4 } from "uuid";
import { copyWorkbookPivotExpansionPoints } from "../../../../data/pivot/hierarchy/catalog";
import { canUseWorkbookPivotSlicerField, copyWorkbookPivotSlicer, sameWorkbookPivotSlicerSource, workbookPivotSlicerFieldSettings } from "../../../../data/pivot/slicer/model";
import type { WorkbookPivotSlicer } from "../../../../data/pivot/slicer/types";
import type { WorkbookPivotAction, WorkbookPivotTable } from "../../../../data/pivot/types";
import { WorkbookError } from "../../../../model/error";
import { workbookRangesOverlap } from "../../../../model/range";
import type { WorkbookRange } from "../../../../model/types";
import { relocateWorkbookDrawingAnchor, workbookDrawingAnchorRange } from "../../../../presentation/drawing/anchor";
import type { WorkbookAxisMove, WorkbookAxisSplice } from "../../../../structure/types";
import type { WorkbookPivotSlicerDraftPort } from "./types";

/** @param port - Report draft and authorization. @returns Mutations that keep all connected report selections consistent. */
export function createWorkbookPivotSlicerDraft(port: WorkbookPivotSlicerDraftPort) {
  /** @returns Slicers at the current revision, even after an earlier edit in the batch. */
  function groups(): WorkbookPivotSlicer[] {
    return [...port.tables()].flatMap(table => table.slicers ?? []);
  }

  /** @param group - Cache group. @returns Source, outputs and controls touched by a change to this group's configuration. */
  function scopes(group: WorkbookPivotSlicer): WorkbookRange[] {
    return [...group.views.map(({ anchor }) => workbookDrawingAnchorRange(anchor)), ...group.reports.flatMap(id => {
      const table = port.table(id);
      return table ? [table.source, table.output] : [];
    })];
  }

  /** @param owner - Primary report. @param prior - Group to replace. @param next - Updated state if at least one member and view remain. */
  function replace(owner: WorkbookPivotTable, prior: string, next?: WorkbookPivotSlicer): void {
    const { slicers, ...definition } = owner;
    const list = [...slicers ?? []];
    const index = list.findIndex(group => group.id === prior);
    if (index >= 0) list.splice(index, 1, ...(next ? [next] : []));
    else if (next) list.push(next);
    const table = Object.freeze({ ...definition, ...(list.length && { slicers: Object.freeze(list) }) });
    copyWorkbookPivotExpansionPoints(owner, table);
    port.stage(table);
  }

  /** @param prior - Old connection and views. @param next - Final group or removal. */
  function change(prior: WorkbookPivotSlicer, next?: WorkbookPivotSlicer): void {
    port.authorize([...scopes(prior), ...(next ? scopes(next) : [])]);
    const owner = port.table(prior.reports[0]!)!;
    if (next?.reports[0] === owner.id) replace(owner, prior.id, next);
    else {
      replace(owner, prior.id);
      if (next) replace(port.table(next.reports[0]!)!, prior.id, next);
    }
  }

  return {
    groups,
    /** @param table - Report being edited. @param field - Source column if this is one field change.
     * @returns Groups directly linked to that report and optional field. */
    linked(table: WorkbookPivotTable, field?: number) {
      return groups().filter(group => (field === undefined || group.field === field) && group.reports.includes(table.id));
    },
    /** @param table - Report that initiated the refresh. @returns The transitive component sharing one refresh cache. */
    refreshTargets(table: WorkbookPivotTable): WorkbookPivotTable[] {
      const links = groups(), reports = new Set([table.id]);
      for (const id of reports) for (const link of links) if (link.reports.includes(id)) {
        for (const report of link.reports) reports.add(report);
      }
      port.authorize(links.filter(link => reports.has(link.reports[0]!)).flatMap(link => scopes(link)));
      return [...reports].map(id => port.table(id)!);
    },
    /** @param group - Affected member selection. @param filter - Filter from a human or the assistant.
     * @returns Whether any connected report changed. */
    filter(group: WorkbookPivotSlicer, filter: NonNullable<Extract<WorkbookPivotAction, { kind: "fieldSettings" }>["change"]["filter"]> | null): boolean {
      if (filter && filter.kind !== "members") throw new WorkbookError("invalid-input", "此字段已连接切片器，请使用成员筛选。");
      port.authorize(scopes(group));
      let changed = false;
      for (const id of group.reports) changed = port.filter(port.table(id)!, { field: group.field, filter }) || changed;
      return changed;
    },
    /** @param owner - Primary report. @param target - Worksheet of the view. @param action - View and connection update.
     * @returns Whether result cells changed while synchronizing newly connected reports. */
    edit(owner: WorkbookPivotTable, target: WorkbookRange, action: Extract<WorkbookPivotAction, { kind: "putSlicer" | "removeSlicer" }>): boolean {
      const id = action.slicerId.toLowerCase();
      const prior = owner.slicers?.find(group => group.id === id);
      if (action.kind === "removeSlicer") {
        const view = prior?.views.find(item => item.id === action.viewId.toLowerCase());
        if (!prior || view?.anchor.sheetId !== target.sheetId) throw new WorkbookError("invalid-input", "当前工作表中找不到此切片器。");
        const views = prior.views.filter(item => item !== view);
        change(prior, views.length ? copyWorkbookPivotSlicer({ ...prior, views }) : undefined);
        return false;
      }
      const { field, view } = action;
      if (prior && prior.field !== field || view.anchor.sheetId !== target.sheetId) {
        throw new WorkbookError("invalid-input", "请选择切片器现有的源字段和目标位置。");
      }
      const reports = action.reports ? [owner.id, ...action.reports.map(value => value.toLowerCase())] : prior?.reports ?? [owner.id];
      const previousView = prior?.views.find(item => item.id === view.id.toLowerCase());
      const changedView = { ...previousView, ...view, caption: action.caption === null ? undefined : action.caption ?? previousView?.caption };
      const views = previousView ? prior!.views.map(item => item === previousView ? changedView : item)
        : [...prior?.views ?? [], changedView];
      const next = copyWorkbookPivotSlicer({ id, field, reports, views });
      const conflicts = groups().filter(group => group !== prior);
      for (const report of next.reports) {
        const linked = port.table(report);
        if (!linked || !sameWorkbookPivotSlicerSource(owner, linked) || !canUseWorkbookPivotSlicerField(linked, field)
          || conflicts.some(group => group.id === id || group.field === field && group.reports.includes(report))) {
          throw new WorkbookError("invalid-input", "请选择使用同一数据源和缓存的透视表，且该字段尚未连接其他切片器。");
        }
      }
      port.authorize([...(prior ? scopes(prior) : []), ...scopes(next)]);
      const filter = workbookPivotSlicerFieldSettings(owner, field)?.filter ?? null;
      let changed = false;
      // A newly connected report adopts the primary report's mask. Other criteria and its layout remain independent.
      for (const report of next.reports.slice(1)) if (!prior?.reports.includes(report)) {
        changed = port.filter(port.table(report)!, { field, filter }) || changed;
      }
      replace(port.table(owner.id)!, id, next);
      return changed;
    },
    /** @param edit - Whole-axis edit in draft coordinates. */
    relocate(edit: WorkbookAxisSplice | WorkbookAxisMove): void {
      for (const prior of groups()) {
        if (!prior.views.some(({ anchor }) => anchor.sheetId === edit.sheetId)) continue;
        const next = copyWorkbookPivotSlicer({ ...prior, views: prior.views.map(view => ({
          ...view, anchor: relocateWorkbookDrawingAnchor(view.anchor, edit)
        })) });
        if (JSON.stringify(prior.views) !== JSON.stringify(next.views)) change(prior, next);
      }
    },
    /** @param scope - Cells whose local movement cannot preserve an intersecting drawing. @param action - Operation name. */
    assertShiftAllowed(scope: WorkbookRange, action: string): void {
      if (groups().some(group => group.views.some(({ anchor }) => workbookRangesOverlap(workbookDrawingAnchorRange(anchor), scope)))) {
        throw new WorkbookError("command-unavailable", `${action}涉及切片器位置，请调整选区。`);
      }
    },
    /** @param reportIds - Reports being removed. @param sheetId - Worksheet being removed, when applicable. */
    detach(reportIds: ReadonlySet<string>, sheetId?: string): void {
      for (const prior of groups()) {
        const reports = prior.reports.filter(id => !reportIds.has(id));
        const views = prior.views.filter(view => view.anchor.sheetId !== sheetId);
        if (reports.length === prior.reports.length && views.length === prior.views.length) continue;
        change(prior, reports.length && views.length ? copyWorkbookPivotSlicer({ ...prior, reports, views }) : undefined);
      }
    },
    /** @param original - Copied worksheet. @param target - New worksheet. @param reports - Report duplicates by prior ID. */
    duplicate(original: string, target: string, reports: ReadonlyMap<string, string>): void {
      for (const prior of groups()) {
        const views = prior.views.filter(view => view.anchor.sheetId === original)
          .map(view => ({ ...view, id: uuidv4(), anchor: { ...view.anchor, sheetId: target } }));
        if (!views.length) continue;
        const copies = prior.reports.map(id => reports.get(id));
        if (copies.every(id => id !== undefined)) {
          const next = copyWorkbookPivotSlicer({ ...prior, id: uuidv4(), reports: copies, views });
          port.authorize([...scopes(prior), ...scopes(next)]);
          replace(port.table(next.reports[0]!)!, next.id, next);
        } else change(prior, copyWorkbookPivotSlicer({ ...prior, views: [...prior.views, ...views] }));
      }
    }
  };
}
