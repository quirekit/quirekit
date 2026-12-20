import {
  isTableGridCellHighlighted, moveTableGridSelection, normalizeTableSize, tableQuickGridSize,
  type QuireTableSize, type TableGridKey
} from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { QuireButton } from "../../button/button";
import { QuireField } from "../../fields/group/field";
import { QuireInputNumber } from "../../fields/number/number";
import { cx } from "../../shared/classes";
import type { QuireTableSizePickerProps } from "./types";

const navigation = ["ArrowDown", "ArrowLeft", "ArrowRight", "ArrowUp", "End", "Home"];
const integerFormat = { maximumFractionDigits: 0, useGrouping: false };

/** @param props - Localized labels, permitted dimensions and commit handlers. @returns A quick grid and custom size form. */
export function QuireTableSizePicker(props: QuireTableSizePickerProps) {
  const {
    labels, maxDimension = 63, initialSize, disabled = false, error, onSelect, onCancel, className, onKeyDown, ...panel
  } = props;
  const limit = Number.isInteger(maxDimension) && maxDimension > 0 ? maxDimension : 63;
  const gridRows = Math.min(tableQuickGridSize.rowCount, limit);
  const gridColumns = Math.min(tableQuickGridSize.columnCount, limit);
  const [point, setPoint] = useState(() => normalizeTableSize(
    initialSize?.rowCount ?? null, initialSize?.columnCount ?? null, limit
  ) ?? { rowCount: 2, columnCount: 2 });
  const active = { rowCount: Math.min(gridRows, point.rowCount), columnCount: Math.min(gridColumns, point.columnCount) };
  const [custom, setCustom] = useState(false);
  const [keyboard, setKeyboard] = useState(false);
  const [rows, setRows] = useState<number | null>(active.rowCount);
  const [columns, setColumns] = useState<number | null>(active.columnCount);
  const size = normalizeTableSize(rows, columns, limit);
  // A quick preview must not overwrite a partially entered custom size.
  const [previewGrid, setPreviewGrid] = useState(false);
  const preview = custom && !previewGrid ? size : active;
  const cell = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const focusRequested = useRef(false);

  useLayoutEffect(() => {
    if (custom) input.current?.focus();
    else cell.current?.focus({ preventScroll: true });
  }, [custom]);
  useLayoutEffect(() => {
    if (!focusRequested.current) return;
    cell.current?.focus({ preventScroll: true });
    focusRequested.current = false;
  }, [point]);

  /** @param event - Physical grid navigation. */
  function navigate(event: KeyboardEvent<HTMLButtonElement>): void {
    setKeyboard(true);
    if (!navigation.includes(event.key)) return;
    event.preventDefault();
    focusRequested.current = true;
    setPoint(moveTableGridSelection(active, event.key as TableGridKey, event.ctrlKey || event.metaKey));
  }

  /** @param next - Complete dimensions selected by the host. */
  function commit(next: QuireTableSize): void {
    if (!disabled && normalizeTableSize(next.rowCount, next.columnCount, limit)) onSelect?.(next);
  }

  return <section {...panel} className={cx("qk-table-size-picker", className)} aria-label={labels.title}
    onKeyDown={event => {
      onKeyDown?.(event);
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      onCancel?.();
    }}>
    <p className="qk-table-size-picker__size" aria-live="polite">{preview ? labels.size(preview) : labels.title}</p>
    <div className="qk-table-size-picker__grid" role="grid" aria-label={labels.title}
      aria-rowcount={gridRows} aria-colcount={gridColumns} onPointerLeave={() => setPreviewGrid(false)} onBlur={() => setPreviewGrid(false)}>
      {Array.from({ length: gridRows }, (_, row) =>
        <div key={row} role="row" className="qk-table-size-picker__row"
          style={{ gridTemplateColumns: `repeat(${gridColumns}, minmax(0, var(--qk-table-grid-cell)))` }}>
          {Array.from({ length: gridColumns }, (_, column) => {
            const next = { rowCount: row + 1, columnCount: column + 1 };
            const tabStop = active.rowCount === next.rowCount && active.columnCount === next.columnCount;
            const selected = preview?.rowCount === next.rowCount && preview.columnCount === next.columnCount;
            return <button key={column} ref={tabStop ? cell : null} type="button" role="gridcell"
              className="qk-table-size-picker__cell" data-table-row={next.rowCount} data-table-column={next.columnCount}
              data-active={selected} data-highlighted={preview && isTableGridCellHighlighted(next, preview) || undefined}
              data-focus-visible={(keyboard && selected) || undefined} aria-label={labels.size(next)}
              aria-selected={selected} tabIndex={tabStop ? 0 : -1} disabled={disabled}
              onMouseDown={event => { if (event.button === 0) event.preventDefault(); }}
              onPointerEnter={() => { setPreviewGrid(true); setKeyboard(false); setPoint(next); }}
              onFocus={event => {
                const element = event.currentTarget;
                setPreviewGrid(true);
                setPoint(next);
                setKeyboard(element.ownerDocument.documentElement.dataset.qkModality !== "pointer" && element.matches(":focus-visible"));
              }}
              onKeyDown={navigate} onClick={() => commit(next)} />;
          })}
        </div>)}
    </div>
    {!custom ? <QuireButton block size="sm" variant="ghost" disabled={disabled}
        onClick={() => { setRows(active.rowCount); setColumns(active.columnCount); setPreviewGrid(false); setCustom(true); }}>
        {labels.custom}
    </QuireButton> : <form className="qk-table-size-picker__form" onSubmit={event => {
      event.preventDefault();
      if (size) commit(size);
    }}>
      <QuireField label={labels.rows} disabled={disabled} width="100%">
        <QuireInputNumber ref={input} label={labels.rows} value={rows === null ? "" : String(rows)} data-table-custom-rows=""
          min={1} max={limit} width="100%" size="sm" formatOptions={integerFormat}
          onValueChange={(_, { valueAsNumber }) => setRows(Number.isFinite(valueAsNumber) ? valueAsNumber : null)} />
      </QuireField>
      <QuireField label={labels.columns} disabled={disabled} width="100%">
        <QuireInputNumber label={labels.columns} value={columns === null ? "" : String(columns)} data-table-custom-columns=""
          min={1} max={limit} width="100%" size="sm" formatOptions={integerFormat}
          onValueChange={(_, { valueAsNumber }) => setColumns(Number.isFinite(valueAsNumber) ? valueAsNumber : null)} />
      </QuireField>
      <div className="qk-table-size-picker__actions">
        <QuireButton size="sm" variant="ghost" disabled={disabled} onClick={() => setCustom(false)}>{labels.back}</QuireButton>
        <QuireButton size="sm" type="submit" color="primary" variant="solid" disabled={disabled || !size} data-table-custom-submit="">{labels.submit}</QuireButton>
      </div>
    </form>}
    {error && <p role="alert" className="qk-table-size-picker__error">{error}</p>}
  </section>;
}
