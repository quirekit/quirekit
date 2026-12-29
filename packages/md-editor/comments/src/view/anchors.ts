import { projectQuireCommentAnchor } from "@quirekit/ui";

/** @param section - Document discussion area, separate from the scrolling comment list.
 * Focus after the drawer releases its focus trap. Existing threads may have their own reply fields.
 */
export function focusDocumentComment(section: HTMLElement | null): void {
  section?.ownerDocument.defaultView?.requestAnimationFrame(() => {
    if (!section.isConnected) return;
    const field = section.querySelector<HTMLTextAreaElement>(".qk-comment-draft--plain textarea");
    field?.scrollIntoView({ block: "center", behavior: "smooth" });
    field?.focus({ preventScroll: true });
  });
}

/**
 * @param previous - Anchor tops last applied to the rail, by item id.
 * @param next - Freshly measured anchor tops.
 * @returns Whether the rail must update: an item appeared, disappeared or moved by more than half a pixel.
 * A submitted draft swaps the `draft` key for the new thread id at the same size, so a new key always counts.
 */
export function anchorsChanged(previous: ReadonlyMap<string, number>, next: ReadonlyMap<string, number>): boolean {
  return next.size !== previous.size || [...next].some(([id, value]) => !previous.has(id) || Math.abs(previous.get(id)! - value) > 0.5);
}

/** @param view - CodeMirror height and coordinate owner. @param element - Comment column.
 * @param slots - Unresolved threads and any pending draft. @returns Tops relative to the shared scrolling surface. */
export function measureCommentAnchors(view: import("@quirekit/cm-view").EditorView, element: HTMLElement,
  slots: readonly { id: string; from: number }[]) {
  const railTop = element.getBoundingClientRect().top, length = view.state.doc.length, next = new Map<string, number>();
  for (const { from, id } of slots) {
    const position = Math.min(from, length);
    const top = view.coordsAtPos(position)?.top ?? view.documentTop + view.lineBlockAt(position).top;
    next.set(id, projectQuireCommentAnchor({ anchorClientY: top, railClientY: railTop }));
  }
  return next;
}
