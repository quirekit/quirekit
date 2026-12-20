import { defaultControlSize } from "@quirekit/ui/shared";
import { createTable, getCoreRowModel } from "@tanstack/table-core";
import {
  changeTableSelection, nextTableSorting, resolveTableSorting, tableColumns, tableColumnSortable, tablePageChecked, tableRowIds
} from "@quirekit/ui/shared";
import { useMemo, type CSSProperties } from "react";
import { QuireButton } from "../button/button";
import { QuireCheckbox } from "../fields/choice/checkbox";
import { QuireEmptyState } from "../display";
import { QuireScrollArea } from "../navigation";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import { sortTableRows } from "./sorting";
import type { QuireTableProps } from "./types";

/** @param props - Host rows, display columns and interaction contracts. @returns Semantic data table. */
export function QuireTable<Row>({ rows, columns, rowKey, size = defaultControlSize, label, labelledby, caption, minWidth = "100%", maxHeight = "none",
  selectable, selectedKeys, defaultSelectedKeys = [], onSelectedKeysChange, rowSelectable, rowLabel, currentRowKey,
  sorting, defaultSorting = null, sortingMode, onSortingChange, loading = false, stickyHeader, headers, cells,
  renderHeader, renderCell, loadingContent, empty, footer }: QuireTableProps<Row>) {
  const text = useQuireKitMessages("table");
  const [order, changeOrder] = useControllable(sorting, defaultSorting, onSortingChange);
  const [keys, select] = useControllable(selectedKeys, defaultSelectedKeys, next => onSelectedKeysChange?.([...next]));
  const active = resolveTableSorting(columns, order);
  // Paging never moves into the renderer. A local sort operates on the supplied complete collection.
  const displayed = useMemo(() => {
    const data = sortingMode === "local" ? sortTableRows(rows, columns, active) : [...rows];
    const ids = tableRowIds(data, rowKey);
    return createTable<Row>({ data, columns: tableColumns(columns), state: {}, onStateChange() {}, renderFallbackValue: null,
      getRowId: (_, i) => ids[i]!, getCoreRowModel: getCoreRowModel() }).getRowModel().rows;
  }, [columns, rows, rowKey, active, sortingMode]);
  const enabled = displayed.filter(row => rowSelectable?.(row.original) !== false).map(row => row.id);
  const allowed = new Set(enabled);
  const selected = new Set(keys);
  const heading = cx("qk-table__heading", !!stickyHeader && "qk-table__heading--sticky");
  /** @param targets - Keys for this page or row. @param name - Accessible selection label. @returns A tri-state control. */
  function checkbox(targets: string[], name: string) {
    return <QuireCheckbox label={name} size={size} checked={targets.length === 1 ? selected.has(targets[0]!) : tablePageChecked(targets, keys)}
      disabled={loading || !targets.some(key => allowed.has(key))}
      onCheckedChange={checked => select(changeTableSelection(keys, targets.filter(key => allowed.has(key)), checked === true))}>
      <span className="sr-only">{name}</span>
    </QuireCheckbox>;
  }
  return <div className={"qk-table qk-table--" + size} style={{ "--qk-table-max-height": maxHeight } as CSSProperties} aria-busy={loading}>
    {loading && <div className="qk-table__status" role="status">{text.loading}</div>}
    <QuireScrollArea axis={maxHeight === "none" ? "horizontal" : "both"} label={text.scrollArea(label || caption || text.table)}
      viewportClass="qk-table__viewport">
      <table className="qk-table__table" style={{ minWidth }} aria-label={label} aria-labelledby={labelledby} aria-busy={loading}>
        {caption && <caption className="qk-table__caption">{caption}</caption>}
        <colgroup>{selectable && <col className="qk-table__selection-column" />}
          {columns.map(column => <col key={column.id} style={{ width: column.width }} />)}</colgroup>
        <thead><tr>
          {selectable && <th scope="col" className={heading}>{checkbox(enabled, text.selectPage)}</th>}
          {columns.map(column => {
            const direction = active?.columnId === column.id ? active.direction : null;
            const sortable = tableColumnSortable(column);
            const toggleSorting = () => { if (sortable && !loading) changeOrder(nextTableSorting(active, column.id)); };
            const render = headers?.[column.id] ?? renderHeader;
            return <th key={column.id} scope="col" className={heading} style={{ textAlign: column.align ?? "start" }}
              aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined}>
              {render ? render({ column, direction, sortable, disabled: loading, toggleSorting, size })
                : sortable ? <QuireButton className="qk-table__sort" size={size} disabled={loading} onClick={toggleSorting}
                  trailing={<QuireIcon name={direction === "asc" ? "arrowUp" : direction === "desc" ? "arrowDown" : "arrowUpDown"} />}>
                  {column.title}</QuireButton> : column.title}
            </th>;
          })}
        </tr></thead>
        <tbody>
          {displayed.map(row => <tr key={row.id} data-row-key={row.id} data-selected={selectable && selected.has(row.id) ? "" : undefined}
            data-current={currentRowKey != null && String(currentRowKey) === row.id ? "" : undefined}
            className={cx("qk-table__row", !!selectable && "qk-table__row--selectable")}>
            {selectable && <td className="qk-table__cell">{checkbox([row.id], text.selectRow(rowLabel?.(row.original) ?? row.id))}</td>}
            {columns.map(column => {
              const Cell = column.rowHeader ? "th" : "td";
              const render = cells?.[column.id] ?? renderCell;
              const value = row.getValue(column.id);
              return <Cell key={column.id} scope={column.rowHeader ? "row" : undefined} className="qk-table__cell"
                style={{ textAlign: column.align ?? "start" }}>
                {render ? render({ row: row.original, column, value, size }) : String(value ?? "—")}
              </Cell>;
            })}
          </tr>)}
          {!displayed.length && <tr><td colSpan={Math.max(1, columns.length + (selectable ? 1 : 0))} className="qk-table__empty">
            {loading ? loadingContent : empty ?? <QuireEmptyState title={text.empty} scene="table" size="sm" illustrated />}
          </td></tr>}
        </tbody>
      </table>
    </QuireScrollArea>
    {footer && <div className="qk-table__footer">{footer}</div>}
  </div>;
}
