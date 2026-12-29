import { watch, type Ref } from "vue";
import type { MsfeEditor } from "@quirekit/msfe-core";
import { bindMdRetainedSelection } from "../../workspace/selection/retained";

/** @param editor - Current editor. Replacing it releases the previous caret and its listeners. */
export function useRetainedSelection(editor: Readonly<Ref<MsfeEditor | undefined>>): void {
  watch(editor, (current, _previous, cleanup) => {
    if (current) cleanup(bindMdRetainedSelection(current));
  }, { immediate:true, flush:"sync" });
}
