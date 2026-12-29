import { ref } from "vue";
import type { Editor } from "@quirekit/core";
import type { BlockFontTarget } from "../../../ui/state/types";
const sessions = new WeakMap<Editor, ReturnType<typeof createSession>>();
/** @returns UI-only scope shared by both toolbars of one document. */
function createSession() { return { target: ref<BlockFontTarget>("all"), dialog: ref(false) }; }
/** @param editor - Document owner. @returns Stable toolbar scope without another editor subscription. */
export function useBlockFontScope(editor: Editor) {
  let session = sessions.get(editor);
  if (!session) { session = createSession(); sessions.set(editor, session); }
  return session;
}
