import type { QuireKitMenuEntry } from "@quirekit/ui";
import { insertSourceBlockAtSelection, withSourceOperation, type MsfeEditor, type MsfeTarget } from "@quirekit/msfe-core";
import type { MdHostInsertion } from "./types";

/** Menu value prefix that keeps host identities apart from built-in insertions. */
export const MD_HOST_INSERTION_PREFIX = "host:";
const registry = new WeakMap<MsfeEditor, readonly MdHostInsertion[]>();

/** @param editor - Mounted editor. @param insertions - Host insertions offered by its menus. */
export function setMdHostInsertions(editor: MsfeEditor, insertions: readonly MdHostInsertion[]): void {
  if (insertions.length) registry.set(editor, insertions); else registry.delete(editor);
}

/** @param editor - Mounted editor. @param value - Menu value. @returns The host insertion it names. */
export function mdHostInsertion(editor: MsfeEditor, value: string): MdHostInsertion | undefined {
  if (!value.startsWith(MD_HOST_INSERTION_PREFIX)) return undefined;
  const id = value.slice(MD_HOST_INSERTION_PREFIX.length);
  return registry.get(editor)?.find(item => item.id === id);
}

/** @param editor - Mounted editor. @param group - Menu group. @returns Menu entries of the host insertions in that group. */
export function mdHostInsertionItems(editor: MsfeEditor, group: "diagrams" | "references"): QuireKitMenuEntry[] {
  return (registry.get(editor) ?? []).filter(item => (item.group ?? "diagrams") === group)
    .map(item => ({ value: `${MD_HOST_INSERTION_PREFIX}${item.id}`, label: item.label, ...(item.icon ? { icon: item.icon } : {}) }));
}

/**
 * Runs a host insertion and writes its block once it resolves; a rejection or empty result writes nothing.
 * @param host - Host insertion.
 * @param commit - Writes the block at the retained insertion point. @param close - Ends the task exactly once.
 * @returns Handle that abandons the task, aborting the host's work.
 */
export function openMdHostInsertion(host: MdHostInsertion, commit: (source: string) => boolean, close: () => void): { close(): void } {
  const controller = new AbortController();
  let open = true;
  /** Ends the task once, from either side. */
  const finish = (): void => { if (open) { open = false; close(); } };
  host.run({ signal: controller.signal }).then(source => { if (open && source?.trim()) commit(source); }, () => undefined).finally(finish);
  return { close() { if (open) { controller.abort(); finish(); } } };
}

/**
 * Runs a host insertion for the caret or selection of a toolbar menu, inserting at that place when it resolves.
 * @param editor - Command owner. @param value - Host menu value. @param target - Selection captured when the menu opened.
 * @returns Whether a host insertion started.
 */
export function openMdHostInsertionAtSelection(editor: MsfeEditor, value: string, target?: MsfeTarget): boolean {
  const host = mdHostInsertion(editor, value);
  if (!host || editor.state.readOnly) return false;
  const range = (target?.selection ?? editor.state.selection).main, lifetime = editor.documentScope;
  const anchor = editor.captureAnchor({ from: range.from, to: range.to }, { inclusiveStart: true, inclusiveEnd: true });
  const operation = { kind: "block.insert", facts: { type: host.id } };
  let cleanup: (() => void) | undefined;
  const task = openMdHostInsertion(host, source => {
    const place = anchor.target();
    return !!place && !lifetime.disposed && editor.run(withSourceOperation(insertSourceBlockAtSelection(source), operation), place).ok;
  }, () => { anchor.release(); cleanup?.(); if (!editor.scope.disposed) editor.focus(); });
  cleanup = editor.scope.own(() => task.close());
  return true;
}
