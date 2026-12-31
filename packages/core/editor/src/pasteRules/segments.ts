import type { Node as PMNode } from "@quirekit/pm";
import { visitQuireNodesBetween } from "../helpers/wideChildren";

/** Contiguous document text a paste rule matches against. */
export interface PasteRuleTextSegment {
  /** Text, with each inline leaf node standing as one object replacement character. */
  readonly text: string;
  /** Document position of the first character. */
  readonly from: number;
}

/**
 * Reads the text of a changed range as runs of contiguous positions, so an index into a run's text
 * plus its start is a document position.
 *
 * A run ends at every textblock boundary and at the edges of inline nodes with content, such as a
 * content control, whose open and close tokens occupy positions but no characters. Code blocks are
 * skipped: pasted code keeps its source text.
 *
 * @param doc - Document after the paste.
 * @param from - Start of the changed range.
 * @param to - End of the changed range.
 * @returns Text runs in document order.
 */
export function readPasteRuleSegments(doc: PMNode, from: number, to: number): PasteRuleTextSegment[] {
  const segments: PasteRuleTextSegment[] = [];
  let text = "";
  let start = 0;
  let next = -1;
  /** Closes the current run. */
  const flush = (): void => {
    if (text) segments.push({ text, from: start });
    text = "";
    next = -1;
  };
  visitQuireNodesBetween(doc, from, to, (node, position) => {
    if (node.isTextblock) {
      flush();
      return node.type.spec.code !== true;
    }
    if (!node.isInline) return undefined;
    let begin: number;
    let piece: string;
    if (node.isText) {
      begin = Math.max(from, position);
      piece = node.text!.slice(begin - position, to - position);
    } else if (node.isLeaf) {
      begin = position;
      piece = "\ufffc";
    } else {
      flush();
      return undefined;
    }
    if (begin !== next) {
      flush();
      start = begin;
    }
    text += piece;
    next = begin + piece.length;
    return undefined;
  });
  flush();
  return segments;
}
