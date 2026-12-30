import { useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";
import {
  createEditorUITableColumnBarStyle, createEditorUITableRowBarStyle, createEditorUITableRailLabel,
  createEditorUITableGridGuideStyle, createEditorUITableRailStyles, editorUITableColumnRailInset, editorUITableKeyboardNeighbor,
  editorUITablePointerNeighbor, createEditorUITableMoveGuideStyle, createEditorUITableMoveController,
  type EditorUITableAxis
} from "@quirekit/editor-ui/controls";
import { TableBoundaries } from "./boundaries";
import type { TableChromeProps } from "./types";

/** @param props - One mounted fragment in scroll space. @returns Rails with one movable keyboard handle and one active boundary. */
export function EditorUITableChrome(props: TableChromeProps) {
  const {fragment, identity, teleportTarget, locale, ownerDocument, rowIndex, columnIndex} = props;
  const [, refresh] = useReducer(n => n+1,0);
  const [axis,setAxis] = useState<EditorUITableAxis>("row");
  const [row,setRow] = useState(rowIndex);
  const [column,setColumn] = useState(columnIndex);
  const [gap,setGap] = useState(rowIndex+1);
  const suppress = useRef(false);
  const move = useMemo(() => createEditorUITableMoveController(),[identity]);
  useLayoutEffect(() => {
    const cancel = () => { move.cancel(); suppress.current=false; };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") {cancel();refresh();} };
    ownerDocument.addEventListener("keydown",key,true);
    return () => { ownerDocument.removeEventListener("keydown",key,true); cancel(); };
  },[move,ownerDocument,teleportTarget]);
  useLayoutEffect(() => {
    setRow(rowIndex);
    setColumn(columnIndex);
    setGap((axis === "row" ? rowIndex : columnIndex)+1);
  },[rowIndex,columnIndex]);

  const currentRow = fragment.rows.find(anchor => anchor.rowIndex === row) ?? fragment.rows[0];
  const currentColumn = fragment.columns.find(anchor => anchor.columnIndex === column) ?? fragment.columns[0];
  const anchor = axis === "row" ? currentRow : currentColumn;
  const index = axis === "row" ? currentRow?.rowIndex : currentColumn?.columnIndex;
  const source = props.moveSource(axis);
  const movable = source !== null && index !== undefined && index >= source.from && index <= source.to;
  const selected = props.selected(axis,index), current = props.current(axis,index);
  const label = createEditorUITableRailLabel(locale,axis,index ?? 0,movable);
  const rail = createEditorUITableRailStyles(fragment.tableRect,props.rowBackground,props.columnBackground);
  const target = move.preview.value;
  const corner = { selected: props.selected("table"), activate: () => props.onSelect("table",undefined,false) };

  /** @param kind - Rail under the pointer. @param next - Source track. @param boundary - Nearest physical gap. */
  function activate(kind: EditorUITableAxis, next: number, boundary: number): void {
    setAxis(kind);
    if (kind === "row") setRow(next);
    else setColumn(next);
    setGap(boundary);
  }
  const inset = editorUITableColumnRailInset(props.columnRailRoom);
  return createPortal(<div className="qk-editor-table__chrome" role="group"
    style={inset === undefined ? undefined : { "--qk-editor-table-column-rail-inset": `${inset}px` } as React.CSSProperties}
    aria-label={locale === "zh-CN" ? "表格操作" : "Table actions"} data-classic-context-from-selection=""
    data-table-selection-owned={props.selectionOwned}>
    {fragment.guides.map(guide => <span key={guide.id} data-table-scroll-position="" data-table-grid-guide="" aria-hidden
      className={"qk-editor-table__grid-guide is-"+guide.orientation} style={createEditorUITableGridGuideStyle(guide.rect)}/>)}
    <span className="qk-editor-table__corner-anchor" style={rail.corner} data-table-scroll-position="">
      {props.renderCorner ? props.renderCorner(corner) : <button type="button" data-table-bar="table"
        className={"qk-editor-table__corner"+(corner.selected ? " is-selected" : "")}
        aria-label={locale === "zh-CN" ? "选择整个表格" : "Select table"} aria-pressed={corner.selected}
        onPointerDown={event => event.preventDefault()} onClick={event => {event.stopPropagation(); corner.activate();}}/>}
    </span>
    {(["column","row"] as const).map(kind => <div key={kind} data-table-scroll-position="" data-table-rail={kind}
      className={(kind === "column" ? "qk-editor-table__column-rail" : "qk-editor-table__row-rail")+(kind === "column" && props.columnRailYields ? " is-yielding" : "")
        +(kind === "column" && inset !== undefined ? " is-thinned" : "")}
      style={rail[kind]} aria-hidden onPointerMove={event => {
        if (event.buttons) return;
        const neighbor = editorUITablePointerNeighbor(fragment,kind,event.currentTarget.getBoundingClientRect(),event);
        if (neighbor) activate(kind,neighbor.index,neighbor.boundaryIndex);
      }} onClick={event => {
        event.preventDefault();
        event.stopPropagation();
        const neighbor = editorUITablePointerNeighbor(fragment,kind,event.currentTarget.getBoundingClientRect(),event);
        if (!neighbor) return;
        activate(kind,neighbor.index,neighbor.boundaryIndex);
        props.onSelect(kind,neighbor.index,event.shiftKey);
      }}/>)}
    {anchor && index !== undefined && <QuireTooltipRoot openDelay={420}>
      <QuireTooltipTrigger asChild>
        <button type="button" data-table-scroll-position="" data-table-bar={axis} data-table-row={axis === "row" ? index : undefined}
          data-table-column={axis === "column" ? index : undefined} data-table-current={current} aria-pressed={selected}
          className={(axis === "column" ? "qk-editor-table__column-bar" : "qk-editor-table__row-bar")+(current ? " is-current" : "")+(selected ? " is-selected" : "")+(movable ? " is-movable" : "")}
          style={axis === "row" ? createEditorUITableRowBarStyle(anchor) : createEditorUITableColumnBarStyle(anchor)}
          aria-label={label} tabIndex={0} onKeyDown={event => {
            const next = editorUITableKeyboardNeighbor(fragment,axis,index,event.key);
            if (next === undefined) return;
            event.preventDefault();
            // The same button keeps focus while its source index changes.
            activate(axis,next,next+1);
          }} onPointerDown={event => {
            event.preventDefault(); event.stopPropagation();
            suppress.current=false;
            if (!event.button && !event.shiftKey && movable) move.start(event,source,fragment);
          }} onPointerMove={event => {
            event.preventDefault(); move.update(event);
            if (move.preview.value) refresh();
          }} onPointerUp={event => {
            event.preventDefault(); event.stopPropagation();
            const result = move.finish(event);
            if (!result) return;
            suppress.current=result.didDrag;
            refresh();
            if (result.request) props.onMove(result.request);
          }} onPointerCancel={e => {move.cancel(e);refresh();}} onLostPointerCapture={e => {move.cancel(e);refresh();}}
          onClick={event => {
            event.preventDefault(); event.stopPropagation();
            if (!suppress.current || !event.detail) props.onSelect(axis,index,event.shiftKey);
            suppress.current=false;
          }}>
          {movable && <span data-table-reorder-grip="" aria-hidden/>}
        </button>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={label} showArrow={false} portalTarget={teleportTarget}/>
    </QuireTooltipRoot>}
    {target && <div className={"qk-editor-table__reorder-guide is-"+target.axis} style={createEditorUITableMoveGuideStyle(target)}
      data-table-scroll-position="" aria-hidden data-table-reorder-guide=""/>}
    <TableBoundaries chrome={props} axis={axis} row={currentRow?.rowIndex ?? rowIndex}
      column={currentColumn?.columnIndex ?? columnIndex} gap={gap}/>
  </div>,teleportTarget);
}
