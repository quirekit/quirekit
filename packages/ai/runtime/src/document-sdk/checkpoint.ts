import { QUIRE_TRANSACTION_ORIGIN_META_KEY, type QuireEditor, type QuireEditorTransactionEvent } from "@quirekit/core";
import { closeHistory, Transform, type Step, type Transaction } from "@quirekit/pm";
import { executionMeta } from "../tool-host/editor-chain";

/** Keep only the inverse steps belonging to this request. A concurrent write disables whole-turn restore.
 * @param editor - Existing editor and undo authority. @param requestId - Native request identity.
 * @returns Finalizer with a single undoable restore if no other writer intervened.
 */
export function watchQuireAiEdits(editor: QuireEditor, requestId: string) {
  const before = editor.state.doc;
  const inverse: Step[] = [];
  const ranges: Array<() => { before: string; after: string }> = [];
  let mixed = false;
  /** @param event - Applied transaction together with its editor normalization steps. */
  function observe(event: QuireEditorTransactionEvent): void {
    const owned = event.transaction.getMeta(executionMeta) === requestId;
    for (const tr of [event.transaction, ...event.appendedTransactions]) {
      if (!tr.docChanged) continue;
      if (!owned) { mixed = true; continue; }
      try {
        tr.steps.forEach((step, i) => {
          const left = tr.docs[i]!, right = tr.docs[i + 1] ?? tr.doc;
          inverse.push(step.invert(left));
          // Materialize text only when a person opens a comparison, including distant changes.
          step.getMap().forEach((a, b, c, d) => {
            ranges.push(() => ({
              before: left.textBetween(Math.max(0, a - 48), Math.min(b + 48, left.content.size), "\n"),
              after: right.textBetween(Math.max(0, c - 48), Math.min(d + 48, right.content.size), "\n")
            }));
          });
        });
      }
      catch { mixed = true; }
    }
  }
  editor.on("transaction", observe);
  return () => {
    editor.off("transaction", observe);
    if (!inverse.length || editor.isDestroyed) return;
    const after = editor.state.doc;
    if (before.eq(after)) return;
    const from = before.content.findDiffStart(after.content) ?? 0;
    // Keep one short local excerpt. Never flatten the whole document for a result card.
    const start = Math.max(0, from - 48);
    const left = before.textBetween(start, Math.min(from + 128, before.content.size), "\n");
    const right = after.textBetween(start, Math.min(from + 128, after.content.size), "\n");
    const excerpt = mixed || left === right ? undefined : { before: left, after: right };
    const current = () => !mixed && !editor.isDestroyed && editor.isEditable && editor.state.doc === after;
    /** @param guard - Checks the latest native revision.
     * @param chain - Inverses in original writing order.
     * @returns Whether the complete chain restored the original document.
     */
    async function rewind(guard: () => boolean, chain: readonly { inverse?: unknown }[]): Promise<boolean> {
      if (!guard() || mixed || editor.isDestroyed || !editor.isEditable) return false;
      const tip = editor.state.doc;
      const steps = chain.flatMap(item => Array.isArray(item.inverse) ? item.inverse as Step[] : []);
      // Validate every inverse off the live document. A failed step never leaves a partial undo.
      const validated = new Transform(tip);
      for (let i = steps.length - 1; i >= 0; i--) if (validated.maybeStep(steps[i]!).failed) return false;
      if (!validated.doc.eq(before)) return false;
      const applied = editor.chain().setMeta(QUIRE_TRANSACTION_ORIGIN_META_KEY, "decision").command(({ tr }: { tr: Transaction }) => {
        if (tr.doc !== tip || !guard()) return false;
        closeHistory(tr);
        for (const step of validated.steps) tr.step(step);
        return true;
      }).run();
      return applied && editor.state.doc.eq(before);
    }
    const history = { before, after, inverse, current, rewind };
    return { from, excerpt, ranges, current, ...(mixed ? {} : { history, restore: () => rewind(current, [history]) }) };
  };
}
