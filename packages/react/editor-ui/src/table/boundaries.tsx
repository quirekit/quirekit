import { useLayoutEffect, useMemo, useReducer, useRef, useState } from "react";
import { QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "@quirekit/ui-react";
import {
  bindEditorUITableResizeHover, createEditorUITableInsertionGuideStyle, createEditorUITableInsertionLabel,
  createEditorUITableInsertionStyle, createEditorUITableResizeController, createEditorUITableResizeGuideStyle,
  createEditorUITableResizeHandleStyle, createEditorUITableResizeHoverGuideStyle, createEditorUITableResizeLabel,
  projectEditorUITableBoundaries
} from "@quirekit/editor-ui/controls";
import type { TableBoundaryProps } from "./types";

/**
 * @param props - One projected rail neighborhood, with client-space hits for document edges.
 * @returns Insertion, segment resize and non-interactive previews in the same scroll owner.
 */
export function TableBoundaries({chrome, axis, row, column, gap}: TableBoundaryProps) {
  const {fragment, identity, locale, teleportTarget, ownerDocument, hitFragment, interactionRoot, documentRoot} = chrome;
  const [, refresh] = useReducer(n => n+1,0);
  const [previewId, setPreviewId] = useState<string|null>(null);
  const [hoverId, setHoverId] = useState<string|null>(null);
  const [pointerId, setPointerId] = useState<string|null>(null);
  const resize = useMemo(() => createEditorUITableResizeController(),[identity]);
  const hover = useRef<ReturnType<typeof bindEditorUITableResizeHover> | null>(null);
  useLayoutEffect(() => {
    const binding = bindEditorUITableResizeHover(interactionRoot ?? teleportTarget, () => documentRoot, setPointerId);
    hover.current = binding;
    return () => { hover.current = null; binding.destroy(); };
  },[interactionRoot,teleportTarget,documentRoot]);
  useLayoutEffect(() => {
    hover.current?.update(hitFragment);
  },[interactionRoot,teleportTarget,documentRoot,hitFragment]);
  useLayoutEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { resize.cancel(); refresh(); } };
    ownerDocument.addEventListener("keydown",key,true);
    return () => { ownerDocument.removeEventListener("keydown",key,true); resize.cancel(); };
  },[resize,ownerDocument,teleportTarget]);
  const anchors = useMemo(() => new Map(fragment.resizes.map(item => [item.id,item])),[fragment]);
  const {insertion, resize: railResize} = useMemo(
    () => projectEditorUITableBoundaries(fragment,axis,row,column,gap), [fragment,axis,row,column,gap]
  );
  const boundary = (pointerId === null ? null : anchors.get(pointerId)) ?? railResize;
  const direction = boundary?.kind === "resize-row" ? "row" : "column";
  const insertionLabel = insertion && createEditorUITableInsertionLabel(locale,insertion);
  const resizeLabel = boundary && createEditorUITableResizeLabel(locale,boundary);
  const preview = resize.preview.value;
  const clearInsert = () => setPreviewId(id => id === insertion?.id ? null : id);
  return <>
    {insertion && insertionLabel && <QuireTooltipRoot openDelay={420}>
      <QuireTooltipTrigger asChild>
        <button type="button" className={"qk-editor-table__boundary-insert "+(axis === "row" ? "is-row" : "is-column")}
          style={createEditorUITableInsertionStyle(insertion,fragment)} data-table-scroll-position=""
          data-table-insert={axis} data-table-boundary={insertion.boundaryIndex} aria-label={insertionLabel}
          onPointerEnter={() => setPreviewId(insertion.id)} onPointerLeave={clearInsert}
          onFocus={() => setPreviewId(insertion.id)} onBlur={clearInsert}
          onPointerDown={event => { event.preventDefault(); event.stopPropagation(); }} onClick={() => {
            setPreviewId(null);
            if (insertion.boundaryIndex !== undefined) chrome.onInsert({axis,boundaryIndex:insertion.boundaryIndex});
          }}><span aria-hidden/></button>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={insertionLabel} showArrow={false} portalTarget={teleportTarget}/>
    </QuireTooltipRoot>}
    {insertion && insertion.id === previewId && <div className={"qk-editor-table__insertion-guide "+(axis === "row" ? "is-row" : "is-column")}
      style={createEditorUITableInsertionGuideStyle(insertion,fragment)} data-table-scroll-position="" aria-hidden data-table-insert-guide={axis}/>}
    {boundary && resizeLabel && <QuireTooltipRoot openDelay={420}>
      <QuireTooltipTrigger asChild>
        <button type="button" className={"qk-editor-table__resize-handle "+(direction === "row" ? "is-row" : "is-column")}
          style={createEditorUITableResizeHandleStyle(boundary)} data-table-scroll-position=""
          data-table-resize={direction} data-table-resize-id={boundary.id} data-table-index={boundary.rowIndex ?? boundary.columnIndex}
          aria-label={resizeLabel} tabIndex={-1} onPointerEnter={() => setHoverId(boundary.id)}
          onPointerLeave={() => setHoverId(id => id === boundary.id ? null : id)} onPointerDown={event => {
            event.preventDefault(); event.stopPropagation();
            if (event.button) return;
            setHoverId(null);
            resize.start(event,boundary,fragment,chrome.sizing,chrome.constrainResize);
            refresh();
          }} onPointerMove={event => {
            event.preventDefault(); resize.update(event);
            if (resize.preview.value) refresh();
          }} onPointerUp={event => {
            event.preventDefault(); event.stopPropagation();
            const request = resize.finish(event);
            refresh();
            if (request) chrome.onResize(request);
          }} onPointerCancel={event => { resize.cancel(event); refresh(); }}
          onLostPointerCapture={event => { resize.cancel(event); refresh(); }}
          onClick={event => { event.preventDefault(); event.stopPropagation(); }}/>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={resizeLabel} showArrow={false} portalTarget={teleportTarget}/>
    </QuireTooltipRoot>}
    {boundary && boundary.id === (pointerId ?? hoverId) && !preview &&
      <div className={"qk-editor-table__resize-hover-guide "+(direction === "row" ? "is-row" : "is-column")}
        style={createEditorUITableResizeHoverGuideStyle(boundary,fragment)} data-table-scroll-position="" aria-hidden
        data-table-resize-hover-guide={direction}/>}
    {preview && <div className={"qk-editor-table__resize-guide is-"+preview.axis} style={createEditorUITableResizeGuideStyle(preview)}
      data-table-scroll-position="" aria-hidden data-table-resize-guide=""/>}
  </>;
}
