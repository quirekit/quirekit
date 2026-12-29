import type { ReactNode } from "react";
import type { EditorUITableChromeProps, EditorUITableAxis, EditorUITableMoveRequest, EditorUITableResizeRequest, EditorUITableInsertionRequest,
  EditorUITableBorderPanelProps, EditorUITableSplitPanelProps, EditorUITableStylePanelProps } from "@quirekit/editor-ui/controls";

/** Canonical model owner handles all four intents. */
export type TableChromeProps = EditorUITableChromeProps & {
  /** Optional product menu trigger. Activate in capture phase to select before opening. */
  renderCorner?:(intent: { selected:boolean; activate:()=>void })=>ReactNode;
  onSelect:(mode:EditorUITableAxis | "table",index:number | undefined,extend:boolean)=>void;
  onMove:(request:EditorUITableMoveRequest)=>void;
  onInsert:(request:EditorUITableInsertionRequest)=>void;
  onResize:(request:EditorUITableResizeRequest)=>void;
};
/** Local drafts preserve intermediate numeric edits. */
export type SplitProps = EditorUITableSplitPanelProps & {
  onRowsChange:(value:string)=>void; onColumnsChange:(value:string)=>void; onApply:()=>void;
};
/** Border intent and commit boundary. */
export type BordersProps = EditorUITableBorderPanelProps & {
  onSelect:(value:string)=>void; onStyle:(value:string | number)=>void; onWidth:(value:string)=>void;
  onFlushWidth:()=>void; onColor:(color:string|null)=>void;
};
/** Model-backed style and conditional regions. */
export type StylesProps = EditorUITableStylePanelProps & {
  onSelect:(value:string)=>void; onOption:(value:string,active:boolean)=>void; onKeepFormatting:(value:boolean)=>void;
};

/** The single insertion and resize neighborhood retained by the mounted rail. */
export type TableBoundaryProps = {
  chrome: TableChromeProps;
  axis: EditorUITableAxis;
  row: number;
  column: number;
  gap: number;
};
