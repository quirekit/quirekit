import type { EditorState } from "@quirekit/cm-state";
import type { MdActivityLocation } from "../vue/activity/types";

/** Comment services the toolbar, file dialog and activity panel read from an editor. */
export interface MdCommentsBridge {
  /** @returns Whether the current user may add comments. */ writable(): boolean;
  /**
   * @param state - Current editor state.
   * @param threadId - Thread recorded by an activity.
   * @returns Where the thread is now.
   */
  locate(state: EditorState, threadId: string): MdActivityLocation;
  /** @returns Whether Markdown can be exported with comment marks. */ exportsReview(): boolean;
  /** @param markdown - Source snapshot. @returns The snapshot with comments written as marks. */ exportReview(markdown: string): Promise<string>;
  /** @returns Whether imported Markdown is scanned for comment marks. */ importsReview(): boolean;
  /**
   * Splits imported Markdown into clean source and comments; the comments are merged after the source is committed.
   * @param markdown - Imported file text.
   * @returns Clean source and a merge step, or null when nothing applies.
   */
  readReview(markdown: string): Promise<MdCommentsReview | null>;
}

/** Imported Markdown with its comment marks removed. */
export interface MdCommentsReview {
  /** Source without marks. */ readonly markdown: string;
  /** Number of comments found. */ readonly count: number;
  /** Adds the found comments once the clean source is in the editor. */ merge(): void;
}
