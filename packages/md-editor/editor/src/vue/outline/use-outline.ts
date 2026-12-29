import { computed, shallowRef, watch } from "vue";
import { buildMdOutlineTree, type MdOutlineEntry } from "../../outline";
import { trackMdOutline } from "../../outline/tracking";
import type { MdOutlineOptions } from "./types";

/** @param options - Reactive editor and outline visibility. @returns Outline state and heading navigation. */
export function useMdOutline(options: MdOutlineOptions) {
  const entries = shallowRef<readonly MdOutlineEntry[]>([]), active = shallowRef<string>();
  const tree = computed(() => buildMdOutlineTree(entries.value));
  let tracker: ReturnType<typeof trackMdOutline> | undefined;
  watch([options.editor, options.presented, options.untitled] as const, ([owner, visible, untitled], _previous, cleanup) => {
    if (!owner || !visible) return;
    tracker = trackMdOutline(owner, untitled, options.readingLine, (next, id) => { entries.value = next; active.value = id; });
    cleanup(() => { tracker?.dispose(); tracker = undefined; });
  }, { immediate: true });
  /** @param id - Heading chosen in the current outline. */
  function navigate(id: string): void { tracker?.navigate(id); }
  return { tree, active, navigate, entries };
}
