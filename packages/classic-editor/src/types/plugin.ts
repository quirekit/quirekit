import type { QuireAnyExtension, QuireEditorPasteEvent, QuireJSONContent } from "@quirekit/core";
import type { ClassicEditorKeyboardShortcut } from "./commands";
import type {
  ClassicEditorActionContextMenuItemContribution,
  ClassicEditorContextMenuItemContribution,
  ClassicEditorActionSelectionPopupItemContribution,
  ClassicEditorSelectionPopupWidgetContribution,
  ClassicEditorContextualPopupItemContribution,
  ClassicEditorContribution,
  ClassicEditorGlobalSettingsSectionContribution,
  ClassicEditorSelectionPopupItemContribution,
  ClassicEditorSidebarPanelContribution,
  ClassicEditorActionToolbarControlContribution
} from "./contributions";
import type { ClassicEditorHookContext } from "./context";
import type { ClassicEditorImportExportService } from "./services";
import type {
  ClassicEditorAudience,
  ClassicEditorSurfaceMode
} from "./ui";

/** Lifecycle shared by full shell plugins and portable session plugins. */
export interface ClassicEditorPluginHooks<Context> {
  /** Called after the product instance and registry are created. */
  readonly onCreate?: ((context: Context) => void) | undefined;
  /** Called after Core, View, and product shell are mounted. */
  readonly onMount?: ((context: Context) => void) | undefined;
  /** Called after product options or editor state update the shell. */
  readonly onUpdate?: ((context: Context) => void) | undefined;
  /**
   * Intercepts a mounted editor paste before Core applies its fallback slice.
   *
   * The hook must decide synchronously whether it owns the event. It may start
   * asynchronous product work after returning `true`.
   *
   * @param context - Current mounted product authorities.
   * @param event - Core paste event and parsed or empty slice.
   * @returns Whether this product plugin consumed the paste.
   */
  readonly onPaste?: ((
    context: Context,
    event: QuireEditorPasteEvent
  ) => boolean | void) | undefined;
  /** Prepares each opened document: the initial document, `update({ document })` and file imports. */
  readonly openDocument?: ClassicEditorOpenDocumentHook | undefined;
  /** Called before a reusable unmount releases Core, View, and shell resources. */
  readonly onUnmount?: ((context: Context) => void) | undefined;
  /** Called once during final product destruction. */
  readonly onDestroy?: ((context: Context) => void) | undefined;
}

/** Facts of one document opening, read before any editor state exists. */
export interface ClassicEditorOpenDocumentContext {
  /** @returns The instance clock; one opening reads it once per plugin. */
  readonly now: () => Date;
  /** Whether the session accepts editing input. */
  readonly editable: boolean;
  /** Whether the document is shared through a collaboration extension of this session. */
  readonly collaborative: boolean;
}

/**
 * Transforms a document that is being opened, before the editor holds it.
 * The result becomes the opened document itself: no transaction, undo step or revision records the change.
 * @param document - Canonical document JSON being opened.
 * @param context - Clock and session facts of this opening.
 * @returns The document to open; return the input when nothing changes.
 */
export type ClassicEditorOpenDocumentHook = (document: QuireJSONContent, context: ClassicEditorOpenDocumentContext) => QuireJSONContent;

/** The part of the product context available without shell-specific UI or service registries. */
export type ClassicSessionContext = Pick<ClassicEditorHookContext, "editor" | "root" | "locale" | "backend"> & {
  /** Document media services when the session is mounted in a Classic workspace. */
  readonly instance?: Pick<ClassicEditorHookContext["instance"], "media">;
};

/** Ordinary product extensions, toolbar commands and hooks accepted by either native host. */
export type ClassicSessionPlugin = Pick<ClassicEditorPlugin, "id" | "audience" | "extensions" | "toolbarPlugins" | "openDocument">
  & ClassicEditorPluginHooks<ClassicSessionContext>;

/** Product-level plugin for UI, services, shortcuts, and lifecycle. */
export interface ClassicEditorPlugin extends ClassicEditorPluginHooks<ClassicEditorHookContext> {
  /** Stable plugin id, unique within one product instance. */
  readonly id: string;
  /** Surface audience inherited by every declaration owned by this plugin. */
  readonly audience?: ClassicEditorAudience | undefined;
  /** Declarative product UI contributions. */
  readonly contributions?: readonly ClassicEditorContribution[] | undefined;
  /** Editor extensions installed into Core while this plugin is installed, after preset and instance extensions. */
  readonly extensions?: readonly QuireAnyExtension[] | undefined;
  /** Framework-neutral tools, evaluated in plugin order on each active ribbon tab. */
  readonly toolbarPlugins?: readonly import("@quirekit/editor-ui/workspace").EditorToolbarPlugin<import("@quirekit/core").QuireEditor>[] | undefined;
  /** Compact-toolbar contributions declared independently from other surfaces. */
  readonly toolbarItems?: readonly ClassicEditorActionToolbarControlContribution[] | undefined;
  /** Right-click menu contributions declared independently from other surfaces. */
  readonly contextMenuItems?: readonly (
    | ClassicEditorContextMenuItemContribution
    | ClassicEditorActionContextMenuItemContribution
  )[] | undefined;
  /** Text-selection popup contributions declared independently from other surfaces. */
  readonly selectionPopupItems?: readonly (
    | ClassicEditorSelectionPopupItemContribution
    | ClassicEditorActionSelectionPopupItemContribution
    | ClassicEditorSelectionPopupWidgetContribution
  )[] | undefined;
  /** Target-keyed contextual Popup Menu items declared independently from other surfaces. */
  readonly contextualPopupItems?: readonly ClassicEditorContextualPopupItemContribution[] | undefined;
  /** Sidebar panels declared independently from other surfaces. */
  readonly sidebarPanels?: readonly ClassicEditorSidebarPanelContribution[] | undefined;
  /** Global-settings sections declared independently from other surfaces. */
  readonly globalSettingsSections?: readonly ClassicEditorGlobalSettingsSectionContribution[] | undefined;
  /** Product keyboard bindings. */
  readonly keyboardShortcuts?: readonly ClassicEditorKeyboardShortcut[] | undefined;
  /** Named import/export services. */
  readonly services?: readonly ClassicEditorImportExportService[] | undefined;
}

/** Readonly normalized product registry exposed for diagnostics and integrations. */
export interface ClassicEditorRegistrySnapshot {
  /** Create-time product surface mode used to select active declarations. */
  readonly surfaceMode: ClassicEditorSurfaceMode;
  /** Installed product plugins in deterministic order. */
  readonly plugins: readonly ClassicEditorPlugin[];
  /** Visible contributions after feature filtering. */
  readonly contributions: readonly ClassicEditorContribution[];
  /** Active product keyboard shortcuts. */
  readonly keyboardShortcuts: readonly ClassicEditorKeyboardShortcut[];
  /** Import/export services keyed by id. */
  readonly services: ReadonlyMap<string, ClassicEditorImportExportService>;
}
