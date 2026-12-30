import type { ClassicEditorMountedRenderable, ClassicEditorRenderContext } from "@quirekit/classic-editor/headless";
import type { ComponentType, ReactNode } from "react";
import type { QuireKitToolbarEntry, QuireKitToolbarRendererScope, QuireKitToolbarRenderers } from "@quirekit/ui-react";
import type { DocumentEditorProps } from "@quirekit/core-react";

import type { ClassicEditorSurfaceMode, ClassicSessionPlugin } from "@quirekit/classic-editor/shared";

/** Rich-text workspace and native renderer. */
export interface ClassicEditorProps extends DocumentEditorProps {
  /**
   * Leaves the document name, opening, saving, appearance, rendering backend and language of the workspace to the host
   * page. An object also adjusts the header; `hiddenFileItems` takes contribution ids such as `document.export.json`.
   */
  embedded?: import("@quirekit/editor-ui-react").EditorEmbeddingOption | undefined;
  /** Session declarations installed after the preset when opening a document. */
  plugins?: readonly ClassicSessionPlugin[];
  /** Enable developer-only contributions explicitly. */
  surfaceMode?: ClassicEditorSurfaceMode;
  /** Receive the same document, page metrics and resources used by the file menu after mounting. */
  onDocumentReady?: (target: ClassicFileTarget) => void;
  /** Optional native side panel. The host may also use the generic renderEnd slot. */
  renderDocumentPanel?: (context: ClassicPanelContext) => ReactNode;
  /** Lazy full-conversion worker for binary Word documents, including files named .docx. */
  createLegacyDocWorker?: () => Worker;
  /** Conversion diagnostics are delivered after successful replacement. */
  onImportReport?: (report: ClassicImportReport) => void;
  /** Optional template gallery, rendered only while the user is choosing a document. */
  renderTemplates?: (accept: (instance: { document: ReturnType<ClassicFileTarget["editor"]["getJSON"]>; name: string }) => void) => ReactNode;
  /** Print the complete document through the host's fixed-layout service. */
  onPrint?: (context: ClassicFileContext) => Promise<void>;
  /** Optional host for persistent files. Import and export remain available for local copies. */
  storage?: ClassicStoragePlugin;
  /** Additional output services such as PDF and OFD, loaded on demand. */
  fileExports?: readonly ClassicFileExport[];
  /** Per-instance assets for display and host persistence. */
  media?: import("@quirekit/classic-editor/media").ClassicEditorMediaServices;
  /** Optional document and command assembly, shared by both Classic surfaces. */
  preset?: ClassicEditorPreset;
  /** Editor-owned name changed through the standalone title or file picker. */
  onRename?: (title: string) => void;
  /** Explicit font providers and persistence. Pass false to disable acquisition. */
  webFonts?: import("@quirekit/classic-editor/shared").ClassicEditorWebFontOptions | false;
  /** Available typefaces in the current host. */
  fontFamilies?: readonly string[];
  /** Stylesheet families including translated labels and available weights. */
  mountedFamilies?: readonly import("@quirekit/classic-editor/shared").ClassicEditorMountedFontFamily[];
  /** Request a mode change when the host controls the backend. */
  onBackendChange?: (backend: "canvas" | "svg") => void;
  /** Default renderer is canvas. */ backend?: "canvas" | "svg";
  /** Clock for plugins that prepare an opened document, such as refreshing dates; defaults to the system time. */
  now?: () => Date;
}

/** Doc-owned URLs may resolve independently of viewport navigation. */
export interface ClassicEditorImageGalleryItem {
  /** Stable asset key. */ id: string;
  /** Resolution state. */ status: "loading" | "failed" | "ready";
  /** Caller-owned URL. */ url: string | null;
  /** Image description. */ altText: string;
  /** Display name. */ label: string;
  /** Surface behind transparent pixels. */ background?: string;
}

/** Controlled navigation through the current document's images. */
export interface ClassicEditorImageGalleryProps {
  /** Whether the viewer is visible. */ show: boolean;
  /** Ordered assets. */ items: readonly ClassicEditorImageGalleryItem[];
  /** Index including pending items. */ activeIndex: number;
  /** Host overlay target. */ themeRoot?: HTMLElement;
  /** Locale. */ lang?: string;
  /** Dismissal. */ onClose: () => void;
  /** Navigation in source order. */ onIndexChange: (index: number) => void;
  /** Download or other product commands. */ actions?: (item: ClassicEditorImageGalleryItem, index: number) => import("react").ReactNode;
}

/** Selection-based typography with optional extension controls. */
export interface ClassicTextSettingsProps {
  /** Mounted editor and current locale. */ context: { editor: import("@quirekit/core-react").Editor; locale?: string };
  /** Additional logical names provided by the host. */ fontFamilies?: readonly string[];
  /** Stylesheet families including translated labels and available weights. */
  mountedFamilies?: readonly import("@quirekit/classic-editor/shared").ClassicEditorMountedFontFamily[];
  /** Font library and command. */ family?: import("@quirekit/editor-ui-react").EditorUIFontInputProps;
  /** Size choices in host units. */ size?: import("@quirekit/editor-ui-react").EditorUIFontInputProps;
  /** Foreground command and current selection color. */ color?: import("@quirekit/editor-ui-react").EditorColorButtonProps;
  /** Additional extension-owned slots. */ children?: import("react").ReactNode;
}

/** Non-fatal diagnostics from the file service selected for this import. */
export interface ClassicImportReport {
  /** Name chosen by the host. */ readonly fileName: string;
  /** Actual reader if the file extension did not match. */ readonly detectedFormat?: string | undefined;
  /** Codec messages. */ readonly warnings: readonly unknown[];
  /** Structural conversion messages. */ readonly diagnostics: readonly unknown[];
  /** Whether the legacy source contained unrepresentable features. */ readonly sourceConversion?: { readonly lossy: boolean } | undefined;
}

/** Stable inputs of a workspace layer that is independent of the chosen toolbar. */
export type ClassicWorkspaceContext = Pick<ClassicEditorRenderContext, "ownerDocument" | "locale">;

/** A document-level contribution shared with the native Vue workspace host. */
export interface ClassicWorkspaceWidget {
  /** Stable plugin contribution identity. */ readonly id: string;
  /** Order relative to the other mounted widgets. */ readonly order?: number;
  /** Mount the controller once, regardless of toolbar or viewport changes. */
  readonly mount: (context: ClassicWorkspaceContext) => ClassicEditorMountedRenderable<ClassicWorkspaceContext>;
}

/** A complete schema with its matching ribbon. The host owns the preset lifetime. */
export interface ClassicEditorPreset {
  /** Session declarations installed before instance plugins. */
  plugins?: readonly ClassicSessionPlugin[];
  /** Reuse document-owned conversions and marks for structural block selections. */
  blockTools?: import("@quirekit/classic-editor/shared").ClassicBlockTools;
  /** Native services mounted for the whole editing session, even without a ribbon. */
  documentSurfaces?: readonly {
    /** Stable identity across tab and rendering backend changes. */
    readonly id: string;
    /** Renders the feature UI and binds it to the live document. */
    readonly Surface: ComponentType<ClassicFileContext & {
      /** One task authority shared by every surface for this document. */
      readonly tasks: import("@quirekit/classic-editor/shared").ClassicEditorTaskFeedbackRuntime;
    }>;
  }[];
  /** Always-mounted document surfaces, including when the host hides the ribbon. */
  workspaceWidgets?: readonly ClassicWorkspaceWidget[];
  /** Let the installed page model resolve each section's physical paper and text area. */
  documentPages?: boolean;
  /** File picker extensions provided by the installed format owner, independent of rendering. */
  fileExtensions?: (legacy: boolean) => readonly string[];
  /** Registered import and export rows in the product menu. */
  fileMenu?: (legacy: boolean) => readonly import("@quirekit/classic-editor/shared").ClassicEditorDocumentServiceMenuContribution[];
  /** Schema-specific file codec with the same lifetime as a single file operation. */
  loadFiles?: (createLegacyDocWorker?: () => Worker) => Promise<{
    /** Parse and replace only inside the guarded synchronous commit. */
    read: (target: ClassicFileTarget & {
      ownerDocument: Document;
      signal: AbortSignal;
      commit: (write: () => boolean) => void;
      /** Opening-password dialog of this product, used for encrypted files. */
      requestPassword?: ClassicPasswordPrompt;
    }, bytes: Uint8Array, fileName?: string) => Promise<ClassicImportReport | void>;
    /** Collect registered media alongside document content. */
    write: (target: ClassicFileTarget, kind?: "document" | "template") => Promise<Uint8Array>;
    /** Opening password that encrypts later saves; absent when the format has none. */
    openPassword?: ClassicOpenPassword;
  }>;
  /** Commands, nodes and marks installed before host extensions. */
  extensions: NonNullable<DocumentEditorProps["extensions"]>;
  /** Prepare local session state before the host receives the editor, even when the ribbon is hidden. */
  prepare?: (editor: import("@quirekit/core-react").Editor, locale: "zh-CN" | "en") => void;
  /** Default document when the host omits content. */
  document: (locale: "zh-CN" | "en") => NonNullable<DocumentEditorProps["content"]>;
  /** Provides the available tools and any task panels. */
  Ribbon: ComponentType<ClassicRibbonProps>;
}

/** Product contributions to the standard responsive tab strip. */
export interface ClassicRibbonModel {
  /** Project feature-owned controls on demand against a complete block selection. */
  blockMenu?: (close: () => void) => import("./blocks/types").ClassicBlockMenu;
  /** Ordered visible tabs, including contextual ones. */
  tabs: readonly { value: string; label: string }[];
  /** Controls for the active tab only. */
  items: readonly QuireKitToolbarEntry[];
  /** Shows the document properties from the file menu; omitted without a preset that has them. */
  openProperties?: (() => void) | undefined;
  /** Desktop order of the active tab, applied after host contributions; a narrow screen keeps the contributed groups. */
  arrange?: ((items: readonly QuireKitToolbarEntry[]) => readonly QuireKitToolbarEntry[]) | undefined;
  /** Project existing controls into the selected mobile task. */
  mobileItems?: (panel: string, items: readonly QuireKitToolbarEntry[]) => readonly QuireKitToolbarEntry[];
  /** Executes a toolbar or menu intent. */
  execute: (value: string) => void;
  /** Resolved across direct formatting, inherited styles and document defaults. */
  effective?: {family:string; points:number|null} | undefined;
  /** Font target for the standard family selector. */
  fontScript?: number;
  /** Renders product fields inside the common toolbar. */
  renderItem?: (scope: QuireKitToolbarRendererScope) => ReactNode;
  /** Named content providers leave externally managed dialogs in the host. */
  renderers?: QuireKitToolbarRenderers;
  /** Current product bindings for the named providers. */
  rendererContext?: unknown;
  /** Renders a picker inside a managed disclosure. */
  renderContent?: (scope: QuireKitToolbarRendererScope) => ReactNode;
}

/** React preset adapter. Document state stays on the command owner. */
export interface ClassicRibbonProps {
  /** Per-document task queue shared with extension surfaces and the feedback host. */
  tasks?: import("@quirekit/classic-editor/shared").ClassicEditorTaskFeedbackRuntime;
  /** True when the standalone header owns the document and rendering menus. */ workspace?: boolean;
  /** Current document and command authority. */ editor: import("@quirekit/core-react").Editor;
  /** Use English copy. */ en: boolean;
  /** Whether the available space requires compact rendering. */ narrow: boolean;
  /** Host lock. */ disabled: boolean;
  /** Picture lifetime spans backend switches. */ media: import("@quirekit/classic-editor/media").ClassicEditorMediaServices;
  /** Font sources and recent choices owned by this editor across renderer switches. */
  fontLibrary?: import("@quirekit/classic-editor/shared").ClassicEditorFontLibrary;
  /** Report a failed asynchronous font command to this workspace. */
  onFontError?: (reason:unknown) => void;
  /** Host-provided font choices. */ fontFamilies: readonly string[];
  /** Stylesheet families including translated labels and available weights. */
  mountedFamilies?: readonly import("@quirekit/classic-editor/shared").ClassicEditorMountedFontFamily[];
  /** Presentation flags shared across renderer changes. */ hints: {invisible:boolean;hidden:boolean};
  /** Create a detached session with fresh renderers for an immutable result. The host that calls this owns destruction. */
  createSnapshot?: (mount: HTMLElement, document: ClassicRibbonProps["editor"]["state"]["doc"]) => ClassicRibbonProps["editor"];
  /** Optional contribution beside the word count in standalone workspaces. */ statusHost?: HTMLElement | null;
  /** Client coordinates of the live pages and changes to the accepted page layout. */
  paper?: import("@quirekit/classic-editor/shared").ClassicEditorPaperGeometry;
  /** Register the companion column kept beside the paper. Release with null on collapse. */
  setDocumentSidebar?: (host: HTMLElement | null) => void;
  /** Shared right-side tool slot, outside the document scroll area. */ sidebarHost?: HTMLElement | null;
  /** Centered ruler host, separate from the full-width header. */ rulerHost?: HTMLElement | null;
  /** A docked navigation pane is available on wide workspaces. */ outline?: boolean;
  /** Toggle the host navigation pane. */ toggleOutline?: () => void;
  /** Current tab identifier. */ tab: string;
  /** Select a contextual tab. */ select: (value: string) => void;
  /** Basic commands, text fields, history and renderer switches. */ base: ClassicRibbonModel;
  /** Renders the standard title, tab bar, file menu and tool strip. */
  render: (model: ClassicRibbonModel) => ReactNode;
}

/** File operations never require the product chrome to be mounted. */
export type ClassicFileTarget = {
  /** Shared command authority. */ editor: ClassicRibbonProps["editor"];
  /** Document resources. */ instance: Pick<ClassicRibbonProps, "media"> & {
    /** Physical page boundaries when attached to a paginated view. */
    readPageLayout?: (document: ClassicRibbonProps["editor"]["state"]["doc"]) => ReturnType<typeof import("@quirekit/classic-editor/shared").readClassicEditorPageLayout>;
    /** Current page field values for export. */
    readPaginationText?: (document: ClassicRibbonProps["editor"]["state"]["doc"]) => ReadonlyMap<number,string> | null;
  };
};

/** Complete context supplied to a host-owned export or print operation. */
export type ClassicFileContext = ClassicFileTarget & {
  /** Current window's document. */ ownerDocument: Document;
  /** Name of this document without the output extension. */ name: string;
  /** Current UI language. */ locale: "zh-CN" | "en";
};

/** A host may supply a lazy component. Storage code is only mounted on the first request. */
export interface ClassicStoragePlugin {
  /** Label for choosing a stored document. */
  openLabel: Readonly<Record<"zh-CN" | "en", string>>;
  /** Dialog and connection lifetime belongs to this document, including across renderer switches. */
  Surface: ComponentType<ClassicStorageProps>;
}

/** Native application binding for storage-backed open, save and save-as operations. */
export interface ClassicStorageProps extends ClassicFileContext {
  /** New identity on each invocation, including a repeated save. */
  request: { action: "open" | "save" | "saveAs" };
  /** @returns Current document exported through the active Word service. */
  read(): Promise<Uint8Array>;
  /** @param file - Selected document to load through the same service as local imports. */
  replace(file: File): Promise<void>;
  /** @param name - Title without extension. */
  rename(name: string): void;
  /** @param status - Localized save status for the title row. */
  onStatus(status: string): void;
}

/** A lazily resolved export that shares the File menu with the built-in formats. */
export interface ClassicFileExport {
  /** Localized format descriptor from the service plugin. */
  item: import("@quirekit/classic-editor/shared").ClassicEditorDocumentServiceMenuContribution;
  /** Generate a local file using the live media store and document. */
  write: (context: ClassicFileContext) => Promise<Blob>;
}

/** Services shared with native document panels. */
export interface ClassicPanelContext extends ClassicFileContext {
  /** Mount a bare right panel in the existing desktop or compact workspace. */
  renderSidebar?: (content: ReactNode, close: () => void) => ReactNode;
  /** Compact action slot in the same title row as history. */
  mobileActions?: HTMLElement | null;
  /** Export the current document through the registered DOCX service. */
  download: () => Promise<void>;
}

/** Anchored Classic inspector with a leading title, compact actions and optional form. */
export interface ClassicEditorPopupCardProps {
  /** Accessible name for both the card and its action group. */ label:string;
  /** Content before the action group. */ leading:ReactNode;
  /** Host-specific geometry and skin on the existing raised card. */ surfaceClass?:string;
  /** Action descriptors retain the Quire toolbar command vocabulary. */ items:readonly QuireKitToolbarEntry[];
  /** Dispatch the selected action or menu item. */ onExecute:(value:string)=>void;
  /** Optional direct editor or notice. */ children?:ReactNode;
}

/** One opening-password question for a selected encrypted file. */
export interface ClassicPasswordRequest {
  /** Selected file name. */
  readonly fileName: string;
  /** Whether the previous attempt used a wrong password. */
  readonly incorrect: boolean;
  /** Cancels the whole open, also while a password is checked. */
  cancel(): void;
}

/** Product dialog answering every attempt of one encrypted open. */
export interface ClassicPasswordPrompt {
  /** @param request - File and previous attempt. @returns The password, or null to cancel. */
  ask(request: ClassicPasswordRequest): Promise<string | null>;
  /** Shows that a submitted password is being checked. */
  checking(): void;
  /** Closes the dialog after the open settles. */
  close(): void;
}

/** In-memory opening password of one editor; the value itself is never readable. */
export interface ClassicOpenPassword {
  /** @param editor - Document owner. @returns Whether saves are encrypted. */
  has(editor: import("@quirekit/core-react").Editor): boolean;
  /** @param editor - Document owner. @param password - New password, or null to remove it. */
  set(editor: import("@quirekit/core-react").Editor, password: string | null): Promise<void>;
  /** @param editor - Document owner. @param listener - Called on change. @returns Unsubscribe. */
  subscribe(editor: import("@quirekit/core-react").Editor, listener: () => void): () => void;
}
