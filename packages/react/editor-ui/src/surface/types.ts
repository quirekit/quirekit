import type { CSSProperties, ReactNode } from "react";
import type { QuireKitTheme, QuireKitToolbarEntry, QuireToolbarProps } from "@quirekit/ui-react";

/** An editor instance owns all the listeners under its private mount point. */
export interface EditorInstance {
  /** Release this mount. */
  destroy(): void | Promise<void>;
}

/** Common presentation and lifecycle for a single document. */
export interface EditorSurfaceProps<Source, Engine> {
  /** Stable initial source. A new identity opens a different document. */
  document: Source;
  /** Permission changes do not replace the source. */
  readOnly?: boolean;
  /** Host theme or the nearest provider. */
  theme?: QuireKitTheme;
  /** Interface colors; the theme's own when omitted. Document content keeps its own colors. */
  colorScheme?: "light" | "dark";
  /** Host locale or the nearest provider. */
  locale?: string;
  /** Override the accessible workspace name. */
  title?: string;
  /** Add, replace or hide commands without replacing a native workspace. */
  toolbarPlugins?: readonly import("@quirekit/editor-ui/workspace").EditorToolbarPlugin<Engine>[];
  /** Hide the toolbar when the embedding host owns it. */
  header?: boolean;
  /** Explicit workspace height, defaulting to available space. */
  height?: CSSProperties["height"];
  /** Exposes the original editing and export commands. */
  onReady?: (instance: Engine) => void;
  /** Mount or command failure. */
  onError?: (reason: unknown) => void;
}

/** Embedding setting shared by the file editors. */
export interface EditorEmbeddingProps {
  /** Hand the document's name, opening, saving, appearance and language to the host page, optionally adjusting the header. */
  embedded?: import("@quirekit/editor-ui/workspace").EditorEmbeddingOption | undefined;
}

/** Inputs shared by all toolbar-backed workspaces. */
export interface EditorWorkspaceProps {
  /** A product that already measures keyboard and device constraints can supply its own layout. */
  compact?: boolean | undefined;
  /** Optional product root for the shared host's container queries. */
  className?:string;
  /** Optional existing product styles for the panel row and the document column. */
  parts?: Partial<Record<"body" | "center", string>>;
  /** Accessible region and toolbar name. */
  label: string;
  /** Bound the work area independently of its content. */
  height?: CSSProperties["height"];
  /** Active theme. */
  theme?: QuireKitTheme | undefined;
  /** Controls and engine language. */
  locale?: string | undefined;
  /** Native toolbar projection, omitted for host-owned controls. */
  items?: readonly QuireKitToolbarEntry[] | undefined;
  /** Route an action to the owning editor. */
  onAction?: ((command: string, payload?: unknown) => void) | undefined;
  /** Custom fields keep the same intent and popup ownership as ordinary toolbar entries. */
  renderItem?: ((scope: import("@quirekit/ui-react").QuireKitToolbarRendererScope) => ReactNode) | undefined;
  /** Product ribbon replacing the generic toolbar. */
  header?: ReactNode;
  /** Status and navigation below the document viewport. */
  footer?: ReactNode;
  /** Supplemental controls outside the scrolling viewport. */
  actions?: ReactNode;
  /** Non-blocking status or error. */
  status?: ReactNode;
  /** Navigation before the scrolling document. */ start?: ReactNode;
  /** Inspector or rail after the scrolling document. */ end?: ReactNode;
  /** Center-only ruler or formula controls. */ viewportHeader?: ReactNode;
  /** Document viewport. */
  children: ReactNode;
}

/** Isolated lifetime passed to the product's engine constructor. */
export interface EditorMount<Props> {
  /** Empty, owned element which is detached synchronously on cleanup. */
  container: HTMLElement;
  /** Aborted before the engine is destroyed. */
  signal: AbortSignal;
  /** Last committed callbacks and options, including changes during loading. */
  current: () => Props;
}

/** Small history and navigation snapshot. */
export interface EditorGraphState {
  /** Current scale. */ scale: number;
  /** History position. */ canUndo: boolean;
  /** Future states. */ canRedo: boolean;
  /** Composition lock. */ composing: boolean;
  /** Product lock. */ readOnly: boolean;
  /** Async layout lock. */ busy?: boolean;
  /** Presentation playback owns the workspace. */ presenting?: boolean;
}

/** Shared imperative controls for editable diagrams. */
export interface EditorGraphEngine<State extends EditorGraphState> extends EditorInstance {
  /** @returns Current toolbar projection. */ getState(): State;
  /** @param scale - Requested viewport multiplier. */ setZoom(scale: number): void;
  /** @param value - Permission. */ setReadOnly(value: boolean): void;
  /** @param locale - Interface language. */ setLocale(locale: string): void;
  /** @returns Completion of any synchronous or deferred fitting. */ fit(): void | Promise<void>;
  /** @param action - History direction. @returns Completion of the history operation. */
  execute(action: "undo" | "redo"): void | Promise<void>;
}

/** Workspace options common to graph products. */
export interface EditorGraphProps<Source, Engine> extends EditorSurfaceProps<Source, Engine> {
  /** Lightweight change counter. */ onChange?: (count: number) => void;
}

/** Native graph factory arguments. */
export interface EditorGraphMount<Source, State> {
  /** Scoped mount. */ container: HTMLElement;
  /** Source to edit. */ document: Source;
  /** Permission on first paint. */ readOnly: boolean;
  /** Active language. */ locale: string;
  /** End of mount lifetime. */ signal: AbortSignal;
  /** Lightweight invalidation. */ onChange: (count: number) => void;
  /** Toolbar invalidation. */ onStateChange: (state: State) => void;
  /** Runtime failures. */ onError: (reason: unknown) => void;
}

/** Minimal history contract for asynchronous Office document sessions. */
export interface OfficeSession extends EditorInstance {
  /** @returns Whether undo is available. */ canUndo(): boolean;
  /** @returns Whether redo is available. */ canRedo(): boolean;
  /** @returns Engine result, including asynchronous restores. */ undo(): unknown;
  /** @returns Engine result, including asynchronous restores. */ redo(): unknown;
  /** @param render - Notify after a published change. @returns Unsubscribe function. */
  subscribe(render: () => void): () => void;
}

/** Product-local names for controls shared by the native Office workspaces. */
export interface OfficeWorkspaceLabels {
  /** Product name next to the logo. */ product?: string;
  /** Default visible name when the current title is empty. */ untitled?: string;
  /** Name of the task tab list. */ tabs?: string;
  /** Product dictionary for task names reused in tabs and header actions. */ task?: (name: string) => string;
  /** Filename editor. */ title?: string;
  /** Open a local document. */ open?: string;
  /** Save a copy when the host does not own persistence. */ download?: string;
  /** Accessible name of the active toolbar. */ toolbar?: string;
}

/** A product's command set for the current render, projected only for its active tab. */
export interface OfficeWorkspaceSpec<Session> {
  /** Accessible document name. */ label: string;
  /** Resolved names from the corresponding product dictionary. */ labels?: OfficeWorkspaceLabels;
  /** Controls anchored to the document column, above its scrolling viewport. */ viewportHeader?: ReactNode;
  /** Active tab controls or a flat toolbar for an embedded tool. */ tools?: readonly QuireKitToolbarEntry[];
  /** Product actions hosted in the mobile title bar when the side rail is hidden. */
  mobileAction?: ReactNode;
  /** A compact keyboard-aware editing bar replaces the top ribbon when present. */
  mobileBar?: (items: readonly QuireKitToolbarEntry[], execute: (key: string, payload?: unknown) => void) => ReactNode;
  /** Native toolbar layout from the active product, including its touch popup policy. */
  toolbarLayout?: Pick<QuireToolbarProps, "mode" | "variant" | "align" | "overflow" | "popupPresentation">;
  /** Project a mobile shortcut row or the expanded task without losing command ownership. */
  mobileTools?: (entries: readonly QuireKitToolbarEntry[], quick: boolean) => readonly QuireKitToolbarEntry[];
  /** Contextual tasks default to the start. Object tools can follow the built-in tasks. */
  contextTabs?: readonly {value:string;label:string;placement?:"start"|"end"}[];
  /** Hide optional tasks when the command authority is unavailable. */ tabs?: readonly string[];
  /** Local file ownership and validated native imports. */ files?: import("../office/types").OfficeFileControls;
  /** Product-specific layout of the task row, including dashboard mode. */ taskRow?: string | undefined;
  /** Optional product controls next to the built-in file actions. */ headerActions?: ReactNode;
  /** Visible header actions, also available in the file menu. */ fileActions?: readonly QuireKitToolbarEntry[];
  /** Product commands dispatch against the live session. */ execute?: (instance: Session, key: string, payload?: unknown, nativeEvent?: Event) => unknown;
  /** Interactive contents of toolbar disclosures, such as layout galleries. */ renderContent?: (scope: import("@quirekit/ui-react").QuireKitToolbarRendererScope) => ReactNode;
  /** Custom field renderer. */ renderItem?: (scope: import("@quirekit/ui-react").QuireKitToolbarRendererScope) => ReactNode;
  /** Optional controls below the toolbar. */ actions?: ReactNode;
  /** Preserve document actions and task tabs while a full-page panel replaces their toolbar. */
  hideTools?: boolean;
  /** Hide the top controls during full-screen display while retaining formula and status bars. */ hideRibbon?: boolean;
  /** Local host above the soft keyboard, used only while compact. */ mobileOverlay?: HTMLElement | null;
  /** Persistent content over the viewport, including product licensing notices. */ overlay?: ReactNode;
  /** Custom viewport content. */ children?: ReactNode;
  /** Navigation rail. */ start?: ReactNode;
  /** Inspector. */ end?: ReactNode;
  /** Document status and navigation. */ footer?: ReactNode;
  /** Additional transient edit lock. */ locked?: boolean;
}

/** Product chrome can place navigation and zoom outside the editing toolbar. */
export interface EditorGraphWorkspaceScope<State, Engine> {
  /** Current mount, engine or action failure for a workspace with its own feedback. */
  readonly error?: Error;
  /** Current live engine, absent during a source transition. */
  engine: Engine | null;
  /** Last distinct control projection. */
  state: State | undefined;
  /** Stable runtime mount, required even while the engine is loading. */
  host: React.RefObject<HTMLDivElement | null>;
  /** Effective language of the host. */
  locale: string;
  /** Effective theme of the host. */
  theme: QuireKitTheme;
  /** Product commands after applying host contributions. */
  items: readonly QuireKitToolbarEntry[];
  /** Navigation is also unavailable during composition or loading. */
  blocked: boolean;
  /** The document cannot be mutated. */
  locked: boolean;
  /** Recompute document-derived panels only on edits. */
  revision: number;
  /** Dispatch through host plugins and live permission checks. */
  execute: (action: string, payload?: unknown) => void;
  /** Guard asynchronous interactions against document replacement. */
  run: (action: (editor: Engine) => unknown) => void;
}

/** Native panel positions supported by document chat. */
export type EditorAssistantLayout = "side" | "wide" | "page";

/** Host actions passed to a lazily mounted assistant. */
export interface EditorAssistantContext {
  /** Hide this view without aborting its active request. */
  close: () => void;
  /** Current host layout. */
  layout: EditorAssistantLayout;
  /** Ask for a supported panel layout. */
  setLayout: (value: EditorAssistantLayout) => void;
}

/** Conversation controls rendered by a native editor workspace. */
export interface EditorAssistantOptions {
  /** Temporarily conceal the UI while keeping the document connected, such as in focus mode. */
  hidden?: boolean;
  /** Register the assistant only when a document adapter is available. */
  enabled: boolean;
  /** Display the toggle in the compact toolbar. */
  compact: boolean;
  /** Localized accessible name used by the toggle and panel. */
  label: string;
  /** Optional product-specific class on the shared panel. */
  className?: string;
  /** Supported positions, in display order. */
  layouts?: readonly EditorAssistantLayout[];
  /** Application's native conversation UI. */
  render: (context: EditorAssistantContext) => ReactNode;
}
