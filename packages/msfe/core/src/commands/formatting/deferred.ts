import { ensureSyntaxTree, syntaxTree } from "@quirekit/cm-language";
import { EditorSelection, EditorState, StateEffect, StateField, type Extension, type TransactionSpec } from "@quirekit/cm-state";

/** A format a collapsed toggle holds for the text typed next, without writing its markers yet. */
interface DeferredMark {
  /** Where the format starts. */
  readonly at: number;
  /** End of the text composed since, still without markers; equal to `at` before any. */
  readonly end: number;
  /** One marker's spelling. */
  readonly marker: string;
}

/** Block constructs an empty marker pair can turn its line into, such as `****` (a divider) or `~~~~` (a code fence). */
const blockSyntax = new Set(["HorizontalRule", "FencedCode", "CodeBlock", "SetextHeading1", "SetextHeading2"]);

/** Sets or clears the deferred format. */
export const deferredMarkEffect = StateEffect.define<DeferredMark | null>();

/**
 * The deferred format. IME composition into it only extends the held range, since rewriting text around a
 * composition moves the composed text; anything else that edits the source or moves the caret away drops it.
 */
const deferredMark = StateField.define<DeferredMark | null>({
  create: () => null,
  update(value, transaction) {
    for (const effect of transaction.effects) if (effect.is(deferredMarkEffect)) return effect.value;
    if (!value) return null;
    if (transaction.docChanged) {
      if (!transaction.isUserEvent("input.type.compose")) return null;
      let inside = true;
      transaction.changes.iterChangedRanges((from, to) => { if (from < value.at || to > value.end) inside = false; });
      if (!inside) return null;
      return { ...value, at: transaction.changes.mapPos(value.at, -1), end: transaction.changes.mapPos(value.end, 1) };
    }
    const head = transaction.state.selection.main;
    return head.empty && head.head >= value.at && head.head <= value.end ? value : null;
  },
});

/**
 * @param state - Source before the toggle. @param at - Collapsed caret. @param marker - Format marker.
 * @returns Whether an empty marker pair at the caret would turn its line into block syntax, so the pair must wait for text.
 */
export function pairFormsBlock(state: EditorState, at: number, marker: string): boolean {
  const next = state.update({ changes: { from: at, insert: marker + marker } }).state;
  const tree = ensureSyntaxTree(next, Math.min(next.doc.length, at + 2 * marker.length + 1), 100) ?? syntaxTree(next);
  for (let node: ReturnType<typeof tree.resolveInner> | null = tree.resolveInner(at + marker.length, 0); node; node = node.parent) {
    if (blockSyntax.has(node.name)) return true;
  }
  return false;
}

/** @param state - Current source. @param marker - Format marker. @returns Whether that format is deferred at the caret. */
export function isDeferred(state: EditorState, marker: string): boolean {
  const value = state.field(deferredMark, false);
  return !!value && value.marker === marker && value.end === value.at && state.selection.main.empty && state.selection.main.head === value.at;
}

/**
 * Wraps the text composed into a deferred format in its markers, once the composition is over.
 * @param state - Current source.
 * @returns The wrapping, or null when nothing was composed into a deferred format.
 */
export function deferredMarkWrap(state: EditorState): TransactionSpec | null {
  const value = state.field(deferredMark, false);
  if (!value || value.end === value.at) return null;
  return { changes: [{ from: value.at, insert: value.marker }, { from: value.end, insert: value.marker }],
    selection: EditorSelection.cursor(value.end + value.marker.length), effects: deferredMarkEffect.of(null) };
}

/**
 * A collapsed toggle on a line where an empty marker pair would form block syntax holds the format instead,
 * and the first typed text is written inside its markers, so the source never holds `****` or `~~~~` on its own.
 * Composed text is wrapped by `deferredMarkWrap` after the composition ends.
 */
export const deferredMarkInput: Extension = [deferredMark, EditorState.transactionFilter.of(transaction => {
  const value = transaction.startState.field(deferredMark, false);
  if (!value || !transaction.docChanged || !transaction.isUserEvent("input.type") || transaction.isUserEvent("input.type.compose")) return transaction;
  let typed: string | null = null, single = true;
  transaction.changes.iterChanges((from, to, _fromB, _toB, inserted) => {
    if (typed !== null || from !== value.end || to !== value.end) single = false;
    else typed = inserted.toString();
  });
  if (!single || !typed || /\n/u.test(typed)) return transaction;
  // Text typed right after a composition that is not wrapped yet joins it inside the markers.
  const text: string = typed;
  return { changes: [{ from: value.at, insert: value.marker }, { from: value.end, insert: text + value.marker }],
    selection: EditorSelection.cursor(value.end + value.marker.length + text.length),
    effects: deferredMarkEffect.of(null), userEvent: "input.type", scrollIntoView: true };
})];
