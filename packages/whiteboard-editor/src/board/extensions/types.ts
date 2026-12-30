import type {
  AnyExtension,
  BrushKeys,
  Chain,
  ExtensionCalls,
  Registry,
  TaskCalls,
  TaskOptions
} from "@quirekit/whiteboard-core";
import type { WhiteboardJson } from "@quirekit/whiteboard";
import type { Brush, Point, Tool } from "../model/types";
import type { WhiteboardEditor } from "../types";
export type ContentCommands = {
  selectAll(): boolean;
  selectObjects(ids: readonly string[]): boolean;
  groupSelection(): boolean;
  ungroupSelection(): boolean;
  duplicateSelection(): boolean;
  deleteSelection(): boolean;
  moveSelection(delta: { dx: number; dy: number }): boolean;
  insertElement(name: string, input: { start: Point; end: Point; data?: WhiteboardJson }): boolean;
};
type Immediate<E extends readonly AnyExtension[]> = {
  undo(): boolean;
  redo(): boolean;
  openPanel(name: string): boolean;
  setTool(tool: Tool): boolean;
  setBrush(name: Brush | BrushKeys<E>): boolean;
  setStrokeWidth(width: number): boolean;
};
type Edits<E extends readonly AnyExtension[]> = ContentCommands & ExtensionCalls<E>;
export type WorkspaceAPI<E extends readonly AnyExtension[]> = {
  readonly commands: Edits<E> & Immediate<E>;
  can(): Edits<E> & Immediate<E> & { chain(): Chain<Edits<E>> };
  chain(): Chain<Edits<E>>;
  hasCommand(name: string): boolean;
  readonly tasks: TaskCalls<E>;
  readonly on: Registry["on"];
  exportFile(format: string, options: TaskOptions): Promise<Blob>;
  importFile(format: string, file: File, signal?: AbortSignal): Promise<boolean>;
};
export type WhiteboardWorkspace<E extends readonly AnyExtension[] = readonly []> = Omit<
  WhiteboardEditor,
  keyof WorkspaceAPI<readonly []>
> &
  WorkspaceAPI<E>;

/** Live transport, owned by just one mounted board and released on disconnect or disposal. */
export type Room = {
  publish: (before: import("../pages/types").PageState) => void;
  close: () => void;
  paint: (ctx: CanvasRenderingContext2D) => void;
};
type Host = import("../session").Board;
type Item = import("../model/types").Item;
type ChartKind = "bar" | "line" | "radar";
type MindMap = import("@quirekit/mind-map").MindMapDocument;
type AddCommand = (key: string, label: string, run: () => void) => void;
/** Optional browser services. File validation and scene history always stay with the host. */
export type WorkspaceServices = {
  workshop?: { open: (board: Host) => void };
  collaboration?: {
    join: (board: Host, transport?: import("../collaboration/types").WhiteboardTransport, baseline?: Host["options"]["document"]) => Room;
    toggle: (board: Host) => void;
  };
  conversion?: {
    commands: (board: Host, add: AddCommand, root?: Item) => void;
    rows: (text: string) => number;
    chart: (text: string, mode: ChartKind) => Item[] | undefined;
    read: (file: File) => Promise<MindMap[]>;
    write: (doc: MindMap, format: "qmind" | "json" | "xmind") => Promise<Blob>;
  };
};
