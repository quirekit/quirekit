import type { WorkbookAddress } from "@quirekit/workbook";
import type { WorkbookGridCellAnchor, WorkbookGridSelection } from "../types";

/** @param parent - Grid host. @param bounds - Current viewport geometry relative to the host.
 * @returns Two passive indicators with larger finger hit regions. A tap still reaches the underlying cell. */
export function createTouchHandles(parent: HTMLElement, bounds: (cell: WorkbookAddress) => WorkbookGridCellAnchor | null) {
  /** @param side - Corner owner. @returns A visual anchor outside the native hit layer. */
  function handle(side: string) {
    const node = parent.ownerDocument.createElement("span");
    node.dataset.touchCorner = side;
    node.setAttribute("aria-hidden", "true");
    node.hidden = true;
    parent.append(node);
    return node;
  }
  const start = handle("start"), end = handle("end");
  /** @param node - Passive marker. @param anchor - Cell rectangle in host coordinates. */
  function position(node: HTMLElement, anchor: WorkbookGridCellAnchor | null): void {
    node.hidden = !anchor;
    if (!anchor) return;
    node.style.left = (node === start ? anchor.left : anchor.right) + "px";
    node.style.top = (node === start ? anchor.top : anchor.bottom) + "px";
  }
  return {
    /** @param selection - Active visual range, omitted while editing or using another pointer device. */
    update(selection?: WorkbookGridSelection): void {
      const range = selection && !selection.axis && !selection.ranges ? selection.range : undefined;
      position(start, range ? bounds({ sheetId: range.sheetId, row: range.startRow, column: range.startColumn }) : null);
      position(end, range ? bounds({ sheetId: range.sheetId, row: range.endRow, column: range.endColumn }) : null);
    },
    /** @param event - Initial contact. @returns Leading or trailing handle if this drag owns one. */
    hit(event: PointerEvent): "start" | "end" | undefined {
      for (const node of [start, end]) {
        if (node.hidden) continue;
        const rect = node.getBoundingClientRect();
        if (Math.hypot(rect.left + rect.width / 2 - event.clientX, rect.top + rect.height / 2 - event.clientY) <= 14) {
          return node === start ? "start" : "end";
        }
      }
    },
    /** Releases the markers alongside their canvas. */
    dispose(): void { start.remove(); end.remove(); }
  };
}
