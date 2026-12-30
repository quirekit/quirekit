import type { DefinitionLayer, PartialOptions } from "@quirekit/extension-authoring";
import type { WhiteboardElement, WhiteboardJson, WhiteboardScene } from "@quirekit/whiteboard";

/** Portable, immutable drawing inputs. */
export type Point = { readonly x: number; readonly y: number };
/** Each freehand stroke belongs to the scene rectangle in which it began. */
export type WritingArea = Point & { readonly width: number; readonly height: number };
export type Label = string | { readonly zh: string; readonly en: string };
export type InkSample = Point & { readonly pressure: number; readonly tilt: number };
export type InkInput = { readonly samples: readonly InkSample[]; readonly width: number; readonly seed: number };
/** Even-odd local contours. No executable SVG, renderer or DOM handles in the file. */
export type InkPlan = { readonly rings: readonly (readonly Point[])[] };
export type BrushDefinition = {
  readonly label?: Label;
  readonly defaultWidth: number;
  readonly color?: string;
  readonly version: number;
  readonly build: (input: InkInput) => InkPlan;
};
export type ElementInput = { readonly start: Point; readonly end: Point; readonly data: WhiteboardJson };
export type ElementDefinition = {
  readonly version: number;
  readonly validate?: (data: WhiteboardJson) => boolean;
  readonly create: (input: ElementInput) => WhiteboardElement;
};
export type ToolDefinition = {
  readonly label: Label;
  readonly icon: string;
  readonly shortcut?: string;
  readonly element: string;
  readonly data?: WhiteboardJson;
};
export type Action = {
  readonly label: Label;
  readonly icon: string;
  readonly command: string;
  readonly args?: readonly unknown[];
};
export type State = { readonly selection: readonly Readonly<WhiteboardElement>[]; readonly pageId: string };
export type Intent = {
  readonly upsert?: readonly WhiteboardElement[];
  readonly remove?: readonly string[];
  readonly select?: readonly string[];
};
export type Command = (state: State, ...args: never[]) => Intent | false;
export type Scope = "selection" | "page";
export type TaskOptions = { readonly scope: Scope; readonly signal?: AbortSignal };
/** Local provenance in preview order. Never include this in a model request. */
export type SourceItem = { readonly id: string; readonly version: number; readonly nonce: number };
export type TaskSource = {
  readonly documentId: string;
  readonly pageId: string;
  readonly scope: Scope;
  readonly items: readonly SourceItem[];
};
/** A user-confirmed excerpt, with its own original revisions. */
export type LinkedPassage = { readonly text: string; readonly source: TaskSource };
export type TaskContext = {
  readonly source: TaskSource;
  readonly pageId: string;
  readonly scene: WhiteboardScene;
  readonly signal: AbortSignal;
  readonly preview: () => Promise<string>;
  /** Axis-aligned world bounds in paint order, including reverse paths and rotation. */
  readonly objectBounds?: () => readonly { x: number; y: number; width: number; height: number }[];
  /** Render one-based objects within the captured scope, in paint order, at a bounded sampling scale. */
  readonly previewRegion?: (numbers: readonly number[], maxScale: number) => Promise<string>;
};
export type Task = (context: TaskContext, input: never) => Promise<unknown>;
export type FileWriter = {
  readonly label: Label;
  readonly extension?: string;
  readonly write: (context: TaskContext) => Promise<Blob>;
};
export type FileReader = {
  readonly label: Label;
  readonly accept?: string;
  readonly read: (file: File, signal: AbortSignal) => Promise<WhiteboardScene>;
};
export type BoardEvents = {
  transaction: { pageId: string; sequence: number; read: () => WhiteboardScene };
  selectionUpdate: { pageId: string; ids: readonly string[] };
  /** Active mode and the current freehand preset, independent of object selection. */
  toolUpdate: { tool: string; brush: string };
  viewportUpdate: { x: number; y: number; k: number };
  strokeStart: { pageId: string; at: number };
  strokeEnd: { pageId: string; at: number; cancelled: boolean };
  destroy: undefined;
};
export type Overlay = (context: CanvasRenderingContext2D, view: Readonly<BoardEvents["viewportUpdate"]>) => void;
/** Host extensions own their panel content. The editor owns its lifetime and dismissal. */
export type PanelAction = {
  /** Stable key for rows whose visible labels can be identical. */
  readonly key?: string;
  readonly label: string;
  readonly icon: string;
  readonly caption?: boolean;
  readonly execute: () => void;
};
export type PanelContext = {
  readonly container: HTMLElement;
  readonly signal: AbortSignal;
  readonly commands: CommandPort["commands"];
  readonly close: () => void;
  readonly english: boolean;
  readonly source: TaskSource;
  /** Set the localized heading for a new step in this panel without replacing its dismiss control. */
  readonly setHeading?: (title: string) => void;
  /** Check the captured scope again after asynchronous work, before publishing results. */
  readonly isCurrent: () => boolean;
  /** Fit the original beside this panel, preserving the user's manual viewport on dismissal. */
  readonly compareSource?: () => void;
  /** Fit one verified passage in the remaining viewport without changing selection. Omit to clear it. */
  readonly previewSource?: (source?: TaskSource) => "shown" | "missing" | "changed";
  /** Intercept a primary press on an original in the captured scope. Return true to consume the press. */
  readonly onSourcePress?: (visit: (id: string, current: TaskSource) => boolean) => () => void;
  /** Runs only against the scope captured when the panel opened. */
  readonly runTask: (name: string, input?: Readonly<Record<string, unknown>>) => Promise<unknown>;
  /** Return only original stamps that still match. Never reveal neighboring content or replacement revisions. */
  readonly verifiedReferences?: (source: TaskSource) => TaskSource;
  /** Navigate only if all referenced objects still have the captured revisions. */
  readonly reveal: (source: TaskSource) => "shown" | "missing" | "changed";
  /** Place a confirmed passage on the board. Returns a localized message if it could not be inserted. */
  readonly insertLinkedText?: (source: TaskSource, text: string) => string | undefined;
  /** Place an ordered selection in one transaction after validating every citation. */
  readonly insertLinkedTexts?: (passages: readonly LinkedPassage[]) => string | undefined;
  /** Copy only current originals already in this panel's scope, preserving local object IDs. */
  readonly originalPage?: (source: TaskSource) => WhiteboardScene | undefined;
  /** Append one trusted page after explicit confirmation. On success the previous panel closes. */
  readonly appendPage?: (scene: WhiteboardScene) => TaskSource | undefined;
  /** Replace the current actions using the host's native controls. */
  readonly actions: (target: HTMLElement, items: readonly PanelAction[]) => void;
};
export type Panel = {
  readonly label: Label;
  readonly mount: (context: PanelContext) => void;
};
/** Trusted in-memory drawing layers. Raw path strings are never read from documents. */
export type PaintLayer = { d: string; opacity: number; weight: number };
/** Optional projection for a known document brush, shared by Canvas, clipping and SVG. */
export type InkRenderer = {
  readonly outline?: (item: WhiteboardElement, points: readonly Point[], width: number) => number[][];
  readonly layers?: (item: WhiteboardElement, points: readonly Point[], width: number) => PaintLayer[];
};
export type InkRenderers = ReadonlyMap<string, InkRenderer>;
export type Contributions = {
  addInkRenderers: InkRenderer;
  /** Opaque services are resolved and typed by the owning host, never by document content. */
  addServices: object;
  addPanels: Panel;
  addBrushes: BrushDefinition;
  addElements: ElementDefinition;
  addTools: ToolDefinition;
  addCommands: Command;
  addTasks: Task;
  addToolbarItems: Action;
  addContextMenuItems: Action;
  addKeyboardShortcuts: string;
  addImporters: FileReader;
  addExporters: FileWriter;
  addOverlays: Overlay;
  /** Named scene rectangles in priority order. An empty table allows unrestricted freehand input. */
  addWritingAreas: WritingArea;
};
export type Tables = { [K in keyof Contributions]: ReadonlyMap<string, Contributions[K]> };
export type Listener<K extends keyof BoardEvents> = (event: BoardEvents[K]) => void;
export type Commands = Record<string, Command>;
export type Tasks = Record<string, Task>;
export type Brushes = Record<string, BrushDefinition>;
export type Installed = { commands: Commands; tasks: Tasks; brushes: Brushes };
export type AnyExtension = { readonly layer: DefinitionLayer; readonly name: string; readonly types?: Installed };
type Env<O, S> = { readonly name: string; readonly options: O; readonly storage: S; readonly signal: AbortSignal };
// The parent belongs to the previous layer. Inferring it from the result of the current
// hook makes TypeScript discard keys whenever a method reads this.options or this.storage.
type Hook<O, S, T, P = T> = (this: Env<O, S> & { parent?: () => P }) => T;
type LayerShape = Installed & { options: unknown; storage: unknown };
type Root = { [K in keyof LayerShape]: never };
export type Config<O, S, C extends Commands, T extends Tasks, B extends Brushes, Parent extends LayerShape = Root> = {
  name: string;
  version?: string;
  requires?: readonly string[];
  addOptions?: (this: { name: string; parent?: () => Parent["options"] }) => O;
  addStorage?: (this: { name: string; options: O; parent?: () => Parent["storage"] }) => S;
  addExtensions?: Hook<O, S, readonly AnyExtension[]>;
  addCommands?: Hook<O, S, C, Parent["commands"]>;
  addTasks?: Hook<O, S, T, Parent["tasks"]>;
  addBrushes?: Hook<O, S, B, Parent["brushes"]>;
  onCreate?: Hook<O, S, void>;
  onDestroy?: Hook<O, S, void>;
  onSelectionUpdate?: (this: Env<O, S>, event: BoardEvents["selectionUpdate"]) => void;
  /** @param event - Tool or brush changed in this workspace. */
  onToolUpdate?: (this: Env<O, S>, event: BoardEvents["toolUpdate"]) => void;
  onViewportUpdate?: (this: Env<O, S>, event: BoardEvents["viewportUpdate"]) => void;
  onStrokeStart?: (this: Env<O, S>, event: BoardEvents["strokeStart"]) => void;
  onStrokeEnd?: (this: Env<O, S>, event: BoardEvents["strokeEnd"]) => void;
  onTransaction?: (this: Env<O, S>, event: BoardEvents["transaction"]) => void;
} & {
  [K in Exclude<keyof Contributions, "addCommands" | "addTasks" | "addBrushes">]?: Hook<
    O,
    S,
    Record<string, Contributions[K]>
  >;
};
export type Definition<O, S, C extends Commands, T extends Tasks, B extends Brushes> = Omit<AnyExtension, "types"> & {
  readonly types?: { commands: C; tasks: T; brushes: B };
  configure: (patch: PartialOptions<O>) => Definition<O, S, C, T, B>;
  extend: <NC extends Commands = C, NT extends Tasks = T, NB extends Brushes = B>(
    config: Partial<Config<O, S, NC, NT, NB, { options: O; storage: S; commands: C; tasks: T; brushes: B }>>
  ) => Definition<O, S, NC, NT, NB>;
};
export type Registry = Tables & {
  readonly names: ReadonlySet<string>;
  readonly signal: AbortSignal;
  start(): void;
  destroy(): void;
  on<K extends keyof BoardEvents>(event: K, listener: Listener<K>): () => void;
  emit<K extends keyof BoardEvents>(event: K, value: BoardEvents[K]): void;
  listens(event: keyof BoardEvents): boolean;
};
type UnionToIntersection<U> = (U extends unknown ? (arg: U) => void : never) extends (arg: infer I) => void ? I : never;
type Get<E extends readonly AnyExtension[], K extends keyof Installed> = UnionToIntersection<
  NonNullable<E[number]["types"]>[K]
>;
type Calls<C> = {
  [K in keyof C]: C[K] extends (state: State, ...args: infer A) => unknown ? (...args: A) => boolean : never;
};
export type Chain<C> = {
  [K in keyof C]: C[K] extends (...args: infer A) => unknown ? (...args: A) => Chain<C> : never;
} & { run(): boolean };
export type TaskCalls<E extends readonly AnyExtension[]> = {
  [K in keyof Get<E, "tasks">]: Get<E, "tasks">[K] extends (ctx: TaskContext, opts: infer P) => infer R
    ? (options: P & TaskOptions) => R
    : never;
};
export type ExtensionCalls<E extends readonly AnyExtension[]> = Calls<Get<E, "commands">>;
export type BrushKeys<E extends readonly AnyExtension[]> = keyof Get<E, "brushes"> & string;

/** Each call carries values, never executable mutations. */
export type CommandBatch = readonly (readonly [string, readonly unknown[]])[];
export type CommandHost = {
  readonly edits: Iterable<string>;
  readonly actions: Iterable<string>;
  readonly available: () => boolean;
  readonly action: (name: string, args: readonly unknown[], check: boolean) => boolean;
  readonly commit: (calls: CommandBatch, check: boolean) => boolean;
};
export type CommandPort = {
  readonly commands: Readonly<Record<string, (...args: unknown[]) => boolean>>;
  readonly can: () => Readonly<Record<string, (...args: unknown[]) => boolean>> & { chain: () => object };
  readonly chain: () => object;
  readonly hasCommand: (name: string) => boolean;
};
