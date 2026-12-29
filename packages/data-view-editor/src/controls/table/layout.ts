import type { DataField, DataTableView } from "@quirekit/data-view";
import type { ColumnWidthPreview } from "./types";

/**
 * @param view - Visible fields and persisted widths.
 * @param fields - Indexed schema.
 * @param primary - Title identity.
 * @param compact - Narrow visible table width.
 * @param readOnly - Whether the second action button is absent.
 * @param preview - Uncommitted width during a single header drag.
 * @returns Authored widths, flexible action column and exact spacing budget.
 */
export function dataTableLayout(view: DataTableView, fields: ReadonlyMap<string,DataField>, primary: string, compact: boolean,
  readOnly: boolean, preview?: ColumnWidthPreview | null) {
  /** @param id - Schema field. @returns Projected width before the table distributes remaining room. */
  function width(id: string) {
    return preview?.fieldId === id ? preview.width : view.columnWidths?.[id] ?? (id === primary ? (compact ? 104 : 280) : (compact ? 108 : 160));
  }
  const total = view.visibleFieldIds.reduce((sum,id) => sum + width(id),0);
  const minWidth = `calc(${total}px + ${readOnly ? 1 : 2} * var(--dv-control-height) + 2 * var(--dv-table-inset) + 2px)`;
  let actionId = "$actions";
  while (fields.has(actionId)) actionId = "$" + actionId;
  const columns = [
    ...view.visibleFieldIds.map(id => ({id,title:fields.get(id)!.name,width:width(id) + "px",
      align:fields.get(id)!.type === "number" ? "end" as const : "start" as const})),
    {id:actionId,title:""}
  ];
  return {width,minWidth,columns,actionId};
}
