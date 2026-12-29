import type { QuireEditor } from "@quirekit/core";
import { Mapping, type Node } from "@quirekit/pm";

/** The document an edit request was planned on, followed through every transaction since. */
export interface QuireAiEditOrigin {
  /** The document as read. */
  readonly doc: Node;
  /**
   * @param pos - A position in the document as read.
   * @returns Where it is in the editor's document now, or null when what held it is gone.
   */
  map(pos: number): number | null;
  /** Stops following transactions. */
  stop(): void;
}

/**
 * Follows the editor's transactions from its current document, so positions counted there can be found after the parts
 * of an edit are written one by one, each as revision tracking records it.
 *
 * @param editor - Editor the edit writes to.
 * @returns The followed document.
 */
export function followQuireAiEditOrigin(editor: QuireEditor): QuireAiEditOrigin {
  const doc = editor.state.doc, mapping = new Mapping();
  const onTransaction = (event: { readonly transaction: { readonly docChanged: boolean; readonly mapping: Mapping }; readonly appendedTransactions?: readonly { readonly docChanged: boolean; readonly mapping: Mapping }[] }) => {
    for (const transaction of [event.transaction, ...event.appendedTransactions ?? []]) {
      if (transaction.docChanged) mapping.appendMapping(transaction.mapping);
    }
  };
  editor.on("transaction", onTransaction as never);
  return {
    doc,
    map: pos => {
      const result = mapping.mapResult(pos, 1);
      return result.deleted ? null : result.pos;
    },
    stop: () => { editor.off("transaction", onTransaction as never); }
  };
}
