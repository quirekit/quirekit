import { createBlockEditorPreset } from "../preset";
import { createBlockSession } from "./session";
import type { BlockEditorInstance, BlockEditorOptions } from "./types";

/**
 * @param options - Content, semantic extensions, callbacks, and optional host.
 * @returns The continuous-flow session with standalone object dialogs.
 */
export function createBlockEditor(options: BlockEditorOptions = {}): BlockEditorInstance {
  return createBlockSession(options, createBlockEditorPreset);
}
