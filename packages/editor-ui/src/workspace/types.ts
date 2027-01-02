import type { QuireKitMenuEntry } from "@quirekit/ui/shared";

/** Product-owned visibility decision for a workspace notice. */
export interface EditorNoticeSource {
  /** Reads the latest decision without exposing the underlying entitlement. */
  readonly read: () => Promise<boolean>;
  /** Invalidates a pending read and returns the subscription disposer. */
  readonly subscribe: (refresh: () => void) => () => void;
}

/** Localized fit mode or percentage offered by a zoom control. */
export interface EditorZoomChoice {
  /** Stable host mode or decimal percentage. */
  readonly value: string;
  /** Text displayed in the menu. */
  readonly label: string;
}

/** Current viewport state and supported fit modes. */
export interface EditorZoomMenu {
  /** Host-selected mode or manual percentage. */
  readonly value: string;
  /** Effective zoom, including the result of fitting. */
  readonly percent: number;
  /** Host modes in product order. */
  readonly modes: readonly EditorZoomChoice[];
  /** Show only the resolved percentage for the selected fit mode. */
  readonly compact?: boolean | undefined;
  /** Insert the resolved percentage in sorted order even when fitting. */
  readonly includeEffective?: boolean | undefined;
}

/** A portable contribution to the active toolbar. Stable values identify commands across renderers. */
export interface EditorToolbarContribution {
  /** Restrict to a product tab, such as home or insert. Omit to contribute on every tab. */
  readonly tab?: string;
  /** Remove matching entries including children of grouped controls. */
  readonly hide?: readonly string[];
  /** Replace existing entries in place and append new entries in declaration order. */
  readonly items?: readonly import("@quirekit/ui/shared").QuireKitToolbarEntry[];
}

/** Actions receive the live product session. The editor retains responsibility for its history. */
export interface EditorToolbarPlugin<Engine> extends EditorToolbarContribution {
  /** Handlers for contributed items, menu leaves or overridden built-in commands. */
  readonly commands?: Readonly<Record<string, (engine: Engine) => unknown>>;
  /** Allow this plugin's commands in a read-only host, for example a preview or download. */
  readonly readOnly?: boolean;
}

/** Office workspace identities, shared by native shells. */
export type OfficeProduct = keyof typeof import("./products").officeTabs;

/**
 * Renders host controls into the editor header.
 * @param container - Empty element inside the header, kept until the editor unmounts.
 * @returns Optional cleanup run before the container is removed.
 */
export type EditorHostMount = (container: HTMLElement) => void | (() => void);

/** What a document platform changes about the header of an editor it embeds. */
export interface EditorEmbedding {
  /** Set to false to leave out the header with its task tabs and toolbar, for example while reading. */
  readonly header?: boolean | undefined;
  /** Set to false to leave out the File menu. */
  readonly fileMenu?: boolean | undefined;
  /** Further File menu commands to leave out, by value and at any level. */
  readonly hiddenFileItems?: readonly string[] | undefined;
  /**
   * Host commands shown in the same File menu, for example version history or moving the document. The menu reads them
   * each time it opens. An editor command with the same value is left out. The editor's commands follow the host's,
   * unless an entry with the value `editorFileItemsSlot` marks another place for them.
   */
  readonly fileItems?: (() => readonly QuireKitMenuEntry[]) | undefined;
  /** @param value - Chosen entry of `fileItems`, at any level. */
  readonly onFileSelect?: ((value: string) => void) | undefined;
  /** Host controls next to the File menu, where a standalone editor shows the document name. */
  readonly start?: EditorHostMount | undefined;
  /** Host controls at the trailing end of the header. */
  readonly end?: EditorHostMount | undefined;
}

/**
 * Whether a document platform owns the document's name, opening, saving, appearance and interface language. An object
 * also adjusts the remaining header.
 */
export type EditorEmbeddingOption = boolean | EditorEmbedding;

/** Embedding setting with every default applied. */
export interface ResolvedEditorEmbedding {
  /** Whether the editor is part of a host page. */
  readonly embedded: boolean;
  /** Whether the header with tabs and toolbar is rendered. */
  readonly header: boolean;
  /** Whether the File menu is rendered. */
  readonly fileMenu: boolean;
  /** Additional commands to leave out. */
  readonly hiddenFileItems: readonly string[];
  /** Reads the host's own File menu commands. */
  readonly fileItems: EditorEmbedding["fileItems"];
  /** Runs one of the host's commands. */
  readonly onFileSelect: EditorEmbedding["onFileSelect"];
  /** Host controls next to the File menu. */
  readonly start: EditorHostMount | undefined;
  /** Host controls at the trailing end. */
  readonly end: EditorHostMount | undefined;
}
