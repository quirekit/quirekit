import type { ClassicEditorRenderContext } from "@classic/types";

/**
 * @param current - Expanded branches in the current tree.
 * @param previous - Branches in the last projection.
 * @param available - Branches present after document changes.
 * @returns Previously expanded branches plus new sections, without reopening collapsed branches.
 */
export function projectOutlineBranches(current: readonly string[], previous: ReadonlySet<string>, available: ReadonlySet<string>): string[] {
  const expanded = current.filter(id => available.has(id));
  for (const id of available) if (!previous.has(id)) expanded.push(id);
  return expanded;
}

/** @param editor - Current document. @param position - Heading position resolved at activation. */
export function navigateToOutlineHeading(editor: ClassicEditorRenderContext["editor"], position: number): void {
  editor.commands.focus(position + 1, { scrollIntoView: false });
  editor.view.scrollRangeIntoView({ from: position + 1, to: position + 1 }, { block: "start", margin: 24 });
}

/** @param event - Press within the outline tree. */
export function preserveOutlineFocus(event: Pick<PointerEvent, "button" | "pointerType" | "preventDefault">): void {
  // WebKit needs touch compatibility events to activate the selected tree node.
  if (event.button === 0 && event.pointerType !== "touch") event.preventDefault();
}
