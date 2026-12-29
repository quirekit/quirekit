import type { WhiteboardScene } from "@quirekit/whiteboard";

/** The artwork a user can accept or discard without mutating the open board. */
export interface WhiteboardProposal {
  /** Document operation whose chat message owns this draft. */ readonly operationId: string;
  /** Validated page contents. */ readonly scene: WhiteboardScene;
  /** Local PNG generated with this exact source. */ readonly preview: string;
  /** A title for a newly inserted drawing. */ readonly title: string;
  /** Insert after the active page when the model created a separate board. */ readonly newPage: boolean;
}
export type WhiteboardAssistant = Awaited<ReturnType<typeof import("./task").createWhiteboardAssistant>>;

/** Host membership only. Model projection belongs to the registered block item reader. */
export interface WhiteboardSelection {
  /** @returns Visible native identifiers. */ read(): readonly string[];
  /** @param notify - Handle membership changes. @returns Detach. */ subscribe(notify: () => void): () => void;
  /** @param kind - Object without a label. @returns Composer display name. */ name?(kind: string): string | undefined;
}
