import type { QuireAiProviderHostOptions } from "@quirekit/ai-assistant/headless";
import type { MdImageStorage } from "@quirekit/md-editor";
import type { MdEditorPanel } from "@quirekit/md-editor/controls";
import type { AnyExtension } from "@quirekit/msfe-core";

/** Host configuration of the MD Editor assistant. */
export interface MdEditorAiOptions extends QuireAiProviderHostOptions {
  /** Identity the AI writes comments and changes as; default QuireKit AI. */
  readonly agent?: { readonly id: string; readonly name: string } | undefined;
  /** Open the panel when the editor mounts. */
  readonly defaultOpen?: boolean | undefined;
  /** Shows raw review differences for developers. */
  readonly diagnostics?: boolean | undefined;
  /**
   * Identifies the open document, so its conversations are listed and kept across reloads; read when the panel first
   * connects. Absent keeps one unsaved conversation.
   */
  readonly documentKey?: string | (() => string) | undefined;
  /** Where pictures the assistant places are stored; without it, only pictures the user gives by address can be placed. */
  readonly images?: MdImageStorage | undefined;
}

/** Assembled assistant for one page. */
export interface MdEditorAi<Panel = MdEditorPanel> {
  /** Panel to pass to `MdEditor`'s `panels`. */
  readonly panel: Panel;
  /** Extensions to pass to `MdEditor`'s `extensions`, so the assistant can follow and highlight AI changes. */
  readonly extensions: readonly AnyExtension[];
  /** Removes the settings dialog; editors release their conversations themselves. */
  destroy(): void;
}
