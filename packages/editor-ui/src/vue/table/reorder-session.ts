import { shallowRef } from "vue";
import { createEditorUITableMoveController as createController } from "../../controls/table/reorder-session";
import type { EditorUITableMoveController } from "./types";

/** @returns Shared pointer controller with a reactive Vue preview. */
export function createEditorUITableMoveController() {
  const preview = shallowRef<EditorUITableMoveController["preview"]["value"]>(null);
  return { ...createController(preview), preview };
}
