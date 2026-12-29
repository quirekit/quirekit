import { whiteboardNoteTapes, whiteboardWindowNote } from "@quirekit/whiteboard";
import { layoutText, sticky } from "../objects";
import type { Item } from "../types";

/**
 * @param captions - Only labels created or edited in this operation.
 * @param items - Draft before reconnecting arrows.
 * @param changed - Containers to reconnect and lay out again.
 */
export function fitCaptions(captions: readonly Item[], items: Map<string, Item>, changed: Set<string>): void {
  let tapes: ReturnType<typeof whiteboardNoteTapes> | undefined;
  for (const label of captions) {
    const paper = items.get(String(label.containerId));
    if (!paper || paper.locked || !items.has(label.id)) continue;
    if (sticky(paper)) {
      tapes ??= whiteboardNoteTapes([...items.values()]);
      const tape = tapes.get(paper.id);
      const padding = whiteboardWindowNote(paper) ? 56 : tape ? Math.max(40, tape.height + 20) : 24;
      const height = Math.ceil(layoutText(label, paper).height + padding);
      if (height <= paper.height) continue;
      const half = (height - paper.height) / 2,
        angle = Number(paper.angle ?? 0);
      items.set(paper.id, { ...paper, height, x: paper.x - half * Math.sin(angle), y: paper.y + half * (Math.cos(angle) - 1) });
    } else {
      if (!["rectangle", "diamond", "ellipse"].includes(paper.type)) continue;
      const ratio = paper.type === "diamond" ? 0.5 : paper.type === "ellipse" ? 0.7 : 1;
      const size = Number(label.fontSize ?? 20);
      // Keep the inscribed rectangle clear of the sloping sides. Grow around the
      // original center so the first character stays at the empty caret's anchor.
      const ideal = Math.min(size * 7, layoutText({ ...label, autoResize: true }).width);
      const width = Math.max(paper.width, Math.ceil((ideal + 16) / ratio));
      const lines = layoutText(label, { ...paper, width });
      const height = Math.max(paper.height, Math.ceil((lines.height + 16) / ratio));
      if (width === paper.width && height === paper.height) continue;
      items.set(paper.id, {
        ...paper,
        width,
        height,
        x: paper.x - (width - paper.width) / 2,
        y: paper.y - (height - paper.height) / 2
      });
    }
    changed.add(paper.id);
  }
}
