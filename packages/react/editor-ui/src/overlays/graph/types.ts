import type { ReactNode } from "react";
import type { EditorGraphRequest, EditorGraphSave, EmbeddedGraphEngine } from "@quirekit/editor-ui/controls";
export type { EditorGraphRequest, EditorGraphPreview, EmbeddedGraphEngine } from "@quirekit/editor-ui/controls";

/** Localized graph action labels and host rejections. */
export type EditorGraphDialogText = Readonly<Record<"title" | "cancel" | "saving" | "save" | "composing" | "conflict" | "readonly" | "missing", string>>;

/** Shared snapshot and lifetime handling for React graph editor dialogs. */
export interface EditorGraphDialogProps<Source, Engine extends EmbeddedGraphEngine> {
  /** Exact host revision and edit lease. */
  request: EditorGraphRequest<Source>;
  /** Localized labels and failure explanations. */
  text: EditorGraphDialogText;
  /** A pending recovery decision blocks saving an uninspected document. */
  saveBlocked?: boolean;
  /** Product-owned dialog surface. */ dialogClass?: string;
  /** Existing editor workspace class. */
  workspaceClass: string;
  /** Product revision and preview adapter. */
  prepare: EditorGraphSave<Source,Engine>["prepare"];
  /** Product-specific selection tracking for temporary read-only transitions. */
  preserveSelection?: EditorGraphSave<Source,Engine>["preserveSelection"];
  /** @param engine - Active engine on explicit cancellation or acceptance. @returns Completion of local checkpoint cleanup. */
  finish?: (engine: Engine | undefined) => Promise<unknown> | undefined;
  /** @param reason - Original message. @returns A localized failure. */
  failure?: (reason: string) => string;
  /** @param message - Localized failure. @param dismiss - Dismiss without changing source. @param restore - Return focus to the active graph. @returns A separate failure dialog. */
  feedback?: (message: string, dismiss: () => void, restore: () => HTMLElement | null) => ReactNode;
  /** @param options - Engine registration and write guard. @returns Native graph workspace. */
  children: (options: { onReady: (engine: Engine) => void; readOnly: boolean }) => ReactNode;
  /** Dismiss the host after release. */
  onClose: () => void;
}
