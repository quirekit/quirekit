import type { QuireEditor } from "@quirekit/core";
import { projectHiddenText } from "../../formatting/text-panel/hidden/projection";
import { collectClassicSelectedCanvasStyles } from "./canvas-style";
import type { ClassicHiddenTextRange } from "./types";

/**
 * Lists hidden text with the same style inheritance the canvas paints with, so
 * consumers can produce a copy limited to what readers see.
 * @param editor - Editor whose current document is inspected.
 * @returns Ascending, merged ranges of hidden text.
 */
export function collectClassicHiddenTextRanges(editor: QuireEditor): readonly ClassicHiddenTextRange[] {
  const ranges: { from: number; to: number }[] = [];
  editor.state.doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    const contentStart = pos + 1;
    // Inline containers such as content controls hold text of the same line.
    node.descendants((child, offset) => {
      if (!child.isText) return;
      const styles = collectClassicSelectedCanvasStyles(editor, [{ text: child.text ?? "", marks: child.marks, textblock: node, contentStart }]);
      if (projectHiddenText(styles) !== true) return;
      const from = contentStart + offset, to = from + child.nodeSize, last = ranges.at(-1);
      if (last?.to === from) last.to = to;
      else ranges.push({ from, to });
    });
    return false;
  });
  return ranges;
}
