import type { AiChatController, AiChatPresentation } from "../types";

export type { AiChatLocale } from "../types";

/**
 * Where the workspace sits: beside the document, widened with its conversation list, or over the main area with the
 * document as a preview beside it. The host arranges its own surface; the workspace arranges its inside.
 */
export type AiChatLayout = "side" | "wide" | "page";

/** What the workspace shows before the first message. */
export type AiChatStartView = "page" | "composer";

/** Transient host UI. Only the operation ID enters the message projection, never the element or draft. */
export interface AiChatOperationResult {
  /** Stable operation owning the assistant reply. */ readonly operationId: string;
  /** Host-managed UI moved into the message when the matching reply is visible. */ readonly element: HTMLElement;
}

/** Host facts that may change while the workspace stays mounted. */
export interface AiChatWorkspaceMountState extends AiChatPresentation {
  /** Optional review surface for a private host operation. */
  readonly operationResult?: AiChatOperationResult | undefined;
  /** Hides the host surface; the conversation outlives the mount. */
  readonly onClose: () => void;
  /** Current layout; default side. */
  readonly layout?: AiChatLayout | undefined;
  /**
   * What a conversation shows before its first message: the whole start page (default), or only the message box, sized
   * to its content, for a host page that has its own welcome.
   */
  readonly startView?: AiChatStartView | undefined;
  /** Layouts the host can arrange; the layout menu shows when there are two or more. */
  readonly layouts?: readonly AiChatLayout[] | undefined;
  /**
   * Asks the host for another layout; the host rearranges and reports the layout it took with `update`.
   * @param layout - Requested layout.
   */
  readonly onLayoutChange?: ((layout: AiChatLayout) => void) | undefined;
}

/** Host inputs for mounting one AI workspace. */
export interface AiChatWorkspaceMountOptions extends AiChatWorkspaceMountState {
  /** Document that owns the created element. */
  readonly ownerDocument: Document;
  /** Host-owned conversation; mounting never owns its lifetime. */
  readonly controller: AiChatController;
}

/** Retained workspace lifecycle placed by the host. */
export interface AiChatWorkspaceMount {
  /** Element the host inserts into its own surface. */
  readonly element: HTMLElement;
  /**
   * Applies changed host facts without remounting.
   * @param state - Current theme, language and close handler.
   */
  update(state: AiChatWorkspaceMountState): void;
  /** Unmounts the workspace and removes its element. */
  destroy(): void;
}
