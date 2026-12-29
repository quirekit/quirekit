import { onBeforeUnmount, shallowRef, watch, type Ref } from "vue";
import type { EditorState } from "@quirekit/cm-state";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { createMobileClipboard } from "../../../workspace/selection/clipboard/session";

/**
 * Owns only the active clipboard request and optional paste draft session.
 * @param editor - Current source instance.
 * @param state - Already accepted product state, without another document subscription.
 * @param enabled - Current mobile task ownership.
 * @returns Clipboard actions and transient presentation state.
 */
export function useMobileClipboard(editor: Readonly<Ref<MsfeEditor>>, state: Readonly<Ref<EditorState>>, enabled: Readonly<Ref<boolean>>) {
  const busy = shallowRef(false), fallback = shallowRef(false), error = shallowRef<"" | "failed" | "empty">("");
  const session = createMobileClipboard(() => editor.value, () => enabled.value, next => {
    busy.value = next.busy;
    fallback.value = next.fallback;
    error.value = next.error;
  });
  watch([editor, state, enabled], ([owner, current], [old, previous]) => {
    session.validate(old !== owner || current.doc !== previous.doc || current.selection !== previous.selection || current.readOnly !== previous.readOnly);
  }, { flush: "sync" });
  onBeforeUnmount(session.cancel);
  return { busy, fallback, error, ...session };
}
