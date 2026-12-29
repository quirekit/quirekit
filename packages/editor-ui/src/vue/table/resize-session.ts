import { shallowRef } from "vue";
import { createEditorUITableResizeController as createController } from "../../controls/table/resize-session";
import type { EditorUITableResizeController } from "./types";

/** @returns Shared pointer controller with a reactive Vue preview. */
export function createEditorUITableResizeController() {
  const preview = shallowRef<EditorUITableResizeController["preview"]["value"]>(null);
  return { ...createController(preview), preview };
}
