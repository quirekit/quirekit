import { onBeforeUnmount, onMounted, shallowRef } from "vue";
import type { Editor } from "@quirekit/core";
import { bindBlockSelectionTools } from "../../ui/selection/context";
import type { BlockSelectionAnchor, BlockSelectionTarget, BlockSelectionTools } from "../../ui/selection/types";

/** @param editor - Mounted document. @returns Reactive note and divider controls. */
export function useSelectionContext(editor: Editor) {
  const target = shallowRef<BlockSelectionTarget | null>(null);
  const anchor = shallowRef<BlockSelectionAnchor | null>(null);
  let tools: BlockSelectionTools | undefined;
  onMounted(() => {
    tools = bindBlockSelectionTools(editor, next => { target.value = next; }, next => { anchor.value = next; });
  });
  onBeforeUnmount(() => tools?.destroy());
  return { target, anchor, measure: () => tools?.measure() ?? null, opened: () => tools?.opened(),
    execute: (value: string) => tools?.execute(value) };
}
