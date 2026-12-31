import { Extension, readQuireDocumentTransfer, type QuireEditorProps } from "@quirekit/core";
import { Plugin, ReplaceAroundStep, ReplaceStep, type EditorState, type Slice, type Transaction } from "@quirekit/pm";
import type { WordRevisionSockets } from "@quirekit/classic-revision-contract";
import { changedWordResources } from "./changed";
import { bringsWordResourceProblem, checkWordResources } from "./check";
import { removeUnusedWordResources, wordResourcesKey } from "./cleanup";
import { copyWordResources } from "./clipboard/copy";
import { isWholeWordStories } from "./place";
import { renewWordIdentities } from "./clipboard/identity";
import { pasteWordResources } from "./clipboard/paste";
import { readWordResourceContent } from "./clipboard/transport";
import { createWordResourceCollabRules } from "./collab";
import { readWordResourceTable, referencesOf } from "./table";
import type { WordResource, WordResourceTable } from "./types";

/**
 * Copies, pastes and removes the content that nodes only name, for every feature that declares it with `addWordResources`.
 * Each such feature lists this extension.
 */
export const WordResources = Extension.create({
  name: "wordResources",
  // After the features' own rules: a note first turns pasted text boxes into their text.
  priority: 0,
  /** @returns The rules of all resources. */
  addCollabRules() {
    return createWordResourceCollabRules(readWordResourceTable(this.extensions ?? []));
  },
  /** @returns How revisions treat resources: added content goes with the edit naming it, a decision takes away what it leaves unnamed. */
  addWordRevisionSockets(): WordRevisionSockets {
    const table = readWordResourceTable(this.extensions ?? []);
    return {
      resources: {
        adds: (step, doc) => step instanceof ReplaceStep && step.from === step.to && isWholeWordStories(step, doc),
        changes: (step, doc) => changedWordResources(step, doc, table)
          .map(({ resource, id }) => node => referencesOf(node, table).some(use => use.resource === resource && use.id === id)),
        settle: tr => { removeUnusedWordResources(tr, [tr], table); }
      }
    };
  },
  /** @returns The plugin of all resources. */
  addProseMirrorPlugins() {
    return [createWordResourcePlugin(readWordResourceTable(this.extensions ?? []))];
  }
});

/** @param table - Declared resources. @returns The plugin. */
function createWordResourcePlugin(table: WordResourceTable): Plugin {
  const props: QuireEditorProps = {
    transformPasted: (slice: Slice) => renewWordIdentities(slice, table),
    quireClipboardResources: (slice, view) => copyWordResources(slice, view.state.doc, table),
    quireClipboardResourceContent: readWordResourceContent,
    quireClipboardResourcePaste: context => pasteWordResources(context, table)
  };
  return new Plugin({
    key: wordResourcesKey, props,
    filterTransaction: (tr, state) => (tr.getMeta("uiEvent") !== "paste" && readQuireDocumentTransfer(tr) === undefined)
      || !insertsUse(tr, table) || !losesResource(tr, state, table),
    appendTransaction(transactions, _before, state) {
      const edits = transactions.filter(isLocalEdit);
      const tr = state.tr;
      return edits.length > 0 && removeUnusedWordResources(tr, edits, table) ? tr.setMeta(wordResourcesKey, "cleanup") : null;
    }
  });
}

/** @param tr - Transaction. @returns Whether it is an edit made here; changes of others and loaded content stay out of history. */
function isLocalEdit(tr: Transaction): boolean {
  const root = (tr.getMeta("appendedTransaction") as Transaction | undefined) ?? tr;
  return tr.docChanged && root.getMeta("addToHistory") !== false;
}

/** @param tr - Transaction. @param table - Declared resources. @returns Whether it inserts a node that names a resource. */
function insertsUse(tr: Transaction, table: WordResourceTable): boolean {
  return tr.steps.some(step => (step instanceof ReplaceStep || step instanceof ReplaceAroundStep) && step.slice.content.content.some(table.names));
}

/** @param tr - Paste. @param state - State before it. @param table - Declared resources. @returns Whether it leaves a node without its content. */
function losesResource(tr: Transaction, state: EditorState, table: WordResourceTable): boolean {
  const strict = (resource: WordResource): boolean => resource.missing !== undefined || resource.kept === undefined;
  return bringsWordResourceProblem(checkWordResources(state.doc, table, strict), checkWordResources(tr.doc, table, strict));
}
