import type { MsfeEditor } from "@quirekit/msfe-core";

/** Product language of a panel; matches the editor's control language. */
export type MdEditorPanelLocale = "zh-CN" | "en";

/** Where an open panel is shown: docked at the end, widened, or at the start with the document beside it as a narrower preview. */
export type MdEditorPanelLayout = "side" | "wide" | "page";

/** Host facts a mounted panel may follow without remounting. */
export interface MdEditorPanelState {
  /** Current control language. */
  readonly locale: MdEditorPanelLocale;
  /** Layout the panel is shown in; side unless the panel asked for another. */
  readonly layout?: MdEditorPanelLayout | undefined;
}

/** What the editor gives a panel when it first opens. */
export interface MdEditorPanelContext extends MdEditorPanelState {
  /** Mounted editor of the document beside the panel. */
  readonly editor: MsfeEditor;
  /** Document owning the panel element. */
  readonly ownerDocument: Document;
  /** Closes the panel; its mount stays alive for this document. */
  close(): void;
  /** @param layout - Layout to show the panel in, one of its `layouts`; the editor reports it back through `update`. */
  setLayout(layout: MdEditorPanelLayout): void;
  /**
   * Selects a source range and scrolls it into view.
   * @param range - Source range.
   */
  reveal(range: { readonly from: number; readonly to: number }): void;
}

/** Lifecycle of a mounted panel. */
export interface MdEditorPanelMount {
  /** Element placed inside the panel frame. */
  readonly element: HTMLElement;
  /** @param state - Changed host facts. */
  update(state: MdEditorPanelState): void;
  /** Removes the panel when the editor unmounts or replaces its document. */
  destroy(): void;
}

/**
 * A side panel a host plugs into the editor, such as an assistant. The editor owns the frame,
 * its toggle and its placement beside the document; the panel owns its content.
 */
export interface MdEditorPanel {
  /** Stable identity. */
  readonly id: string;
  /** Toggle and frame label, per control language. */
  readonly label: Readonly<Record<MdEditorPanelLocale, string>>;
  /** Icon name of the toggle, from the shared icon set. */
  readonly icon: string;
  /** Whether the panel is open when the editor mounts. */
  readonly defaultOpen?: boolean | undefined;
  /** Layouts the panel can be shown in; default the side only. Narrow screens always show it as a sheet. */
  readonly layouts?: readonly MdEditorPanelLayout[] | undefined;
  /**
   * Mounts the panel content the first time the panel opens.
   * @param context - Editor, language and frame controls.
   * @returns Mounted content.
   */
  mount(context: MdEditorPanelContext): MdEditorPanelMount;
}
