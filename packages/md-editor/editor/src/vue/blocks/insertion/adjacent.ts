import { syntaxTree, syntaxTreeAvailable } from "@quirekit/cm-language";
import { sourceBlockAt, type MsfeEditor, type MsfeTarget, type SourceAnchor } from "@quirekit/msfe-core";
import type { MdAdjacentInsertion } from "./types";

const adjacentBlocks = new Set(["Table", "FencedCode", "CodeBlock"]);

/** @param editor - Source owner. @param target - Intent captured when opening the menu. @returns A complete table/code block retained until the menu closes, or null for unsupported positions. */
export function captureAdjacentInsertion(editor: MsfeEditor, target: MsfeTarget | undefined): MdAdjacentInsertion | null {
  if (!target || editor.state.selection.ranges.length !== 1 || target.selection.ranges.length !== 1 || !editor.can(() => ({}), target)) return null;
  const range = target.selection.main, block = sourceBlockAt(editor.state, range.from);
  if (!block || range.to > block.to || !adjacentBlocks.has(block.name)) return null;
  const anchor = editor.captureAnchor(block), lifetime = editor.documentScope;
  let released = false;
  return {
    name: block.name,
    /** @param side - Chosen sibling boundary. @returns The mapped complete original block; never a newly selected block. */
    target(side) {
      const mapped = anchor.getRange(), captured = anchor.target();
      if (released || lifetime.disposed || !mapped || !captured || !editor.can(() => ({}), captured)) return null;
      const current = sourceBlockAt(editor.state, mapped.from);
      if (!current || current.name !== block.name || current.from !== mapped.from || current.to !== mapped.to) return null;
      return { controls: { editor, block: current, target: captured }, side };
    },
    /** Release on menu dismissal without changing source or selection. */
    release() { if (!released) { released = true; anchor.release(); } },
  };
}

/**
 * A lazy code grammar can still be loading when the insertion menu first opens. Wait for
 * confirmed syntax at this exact source revision, without forcing parsing or watching scroll.
 * @param editor - Active input owner.
 * @param anchor - Toolbar selection captured before focus moved to a submenu.
 * @returns The original boundary once confirmed, and cleanup for the menu lifetime.
 */
export function observeAdjacentInsertion(editor: MsfeEditor, anchor: SourceAnchor | undefined) {
  const target = anchor?.target(), owner = editor.documentScope, {doc} = editor.state;
  let current = captureAdjacentInsertion(editor,target ?? undefined);
  let stop: (() => void) | undefined;
  if (!current && target) {
    const {from,to} = target.selection.main;
    let until = to;
    // Only inspect the selected syntax ancestry. A known fence must include its closing mark.
    for (let node = syntaxTree(editor.state).resolve(from,1).parent; node; node = node.parent) {
      if (adjacentBlocks.has(node.name)) { until = Math.max(until,node.to); break; }
    }
    if (!syntaxTreeAvailable(editor.state,until)) {
      stop = editor.subscribeState({
        select: state => state.doc !== doc || syntaxTreeAvailable(state,until),
        change: ready => {
          if (!ready || !stop) return;
          stop(); stop = undefined;
          if (!owner.disposed && editor.state.doc === doc) current = captureAdjacentInsertion(editor,anchor?.target() ?? undefined);
        },
      });
    }
  }
  return {
    /** @returns The retained initial sibling boundary, or null until source is confirmed. */
    get current() { return current; },
    /** Cancel any pending syntax admission and release only this session's block anchor. */
    release() { stop?.(); stop = undefined; current?.release(); current = null; },
  };
}
