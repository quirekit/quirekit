import { WorkbookError } from "../../model/error";
import type { WorkbookSnapshot } from "../../model/types";
import { copyWorkbookExternalLinks } from "./cache";
import { mapWorkbookExternalReferences } from "./references";
import type { WorkbookExternalLink, WorkbookExternalLinkChange, WorkbookExternalLinkEdit } from "./types";

/** @param left - First source. @param right - Second source. @returns Whether the binding and every cached value agree. */
export function sameWorkbookExternalLink(left?: WorkbookExternalLink | null, right?: WorkbookExternalLink | null): boolean {
  return left === right || JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

/** @param links - Published source directory. @param edit - Host-confirmed file and values. @returns The next validated directory. */
export function editWorkbookExternalLink(links: readonly WorkbookExternalLink[], edit: WorkbookExternalLinkEdit): readonly WorkbookExternalLink[] {
  const prior = links[edit.slot - 1];
  if (edit.kind === "add" ? edit.slot !== links.length + 1 : !prior) {
    throw new WorkbookError("stale-revision", "引用来源已变化，请重新选择。");
  }
  if (edit.kind === "refresh" && prior?.name.toUpperCase() !== edit.name.toUpperCase()) {
    throw new WorkbookError("invalid-input", "请选择同名文件更新引用，或使用更换来源。");
  }
  if (prior && (prior.sheets.length !== edit.sheets.length || prior.sheets.some((sheet, index) => sheet.name !== edit.sheets[index]?.name))) {
    throw new WorkbookError("invalid-input", "更新后的来源必须保留已登记的工作表名称。");
  }
  const localFile = edit.kind === "refresh" ? prior?.localFile : true;
  const next: WorkbookExternalLink = { slot: edit.slot, name: edit.kind === "refresh" ? prior!.name : edit.name,
    ...(localFile && { localFile }), sheets: edit.sheets };
  const proposed = [...links];
  proposed[edit.slot - 1] = next;
  return sameWorkbookExternalLink(prior, next) ? links : copyWorkbookExternalLinks(proposed);
}

/** @param before - Initial directory. @param after - Confirmed directory. @returns Only changed slot entries. */
export function workbookExternalLinkChanges(before: readonly WorkbookExternalLink[], after: readonly WorkbookExternalLink[]): readonly WorkbookExternalLinkChange[] {
  if (before === after) return [];
  return Object.freeze(after.flatMap((link, index) => sameWorkbookExternalLink(before[index], link) ? [] : [
    Object.freeze({ slot: link.slot, before: before[index] ?? null, after: link })
  ]));
}

/** @param original - Current source directory. @param changes - Exact write or history patch. @returns Validated next directory. */
export function applyWorkbookExternalLinkChanges(original: readonly WorkbookExternalLink[], changes: readonly WorkbookExternalLinkChange[]): readonly WorkbookExternalLink[] {
  const seen = new Set<number>();
  const next = [...original];
  for (const { slot, before, after } of changes) {
    if (!Number.isInteger(slot) || slot < 1 || slot > original.length + changes.length || seen.has(slot)
      || before && before.slot !== slot || after && after.slot !== slot || (!before && !after)) {
      throw new WorkbookError("invalid-input", "工作簿引用变更无效。");
    }
    seen.add(slot);
    if (!sameWorkbookExternalLink(original[slot - 1], before)) throw new WorkbookError("stale-revision", "引用来源已被更新。");
    if (after) next[slot - 1] = after;
  }
  // History can remove a newly appended tail, but must preserve ordinals used by later sources.
  const removed = new Set(changes.filter(change => !change.after).map(change => change.slot));
  while (removed.delete(next.length)) next.pop();
  if (removed.size || next.some((link, index) => link.slot !== index + 1) || Object.keys(next).length !== next.length) {
    throw new WorkbookError("operation-conflict", "已有后续引用来源，无法重排来源序号。");
  }
  return copyWorkbookExternalLinks(next);
}

/** @param snapshot - Inputs after undo. @param changes - Slots removed by this edit. */
export function assertWorkbookExternalLinksUnused(snapshot: WorkbookSnapshot, changes: readonly WorkbookExternalLinkChange[]): void {
  const removed = new Set(changes.filter(change => !change.after).map(change => change.slot));
  if (!removed.size) return;
  for (const sheet of snapshot.sheets) for (const { input } of sheet.cells) {
    if (input.kind !== "formula") continue;
    mapWorkbookExternalReferences(input.formula, ({ slot }) => {
      if (removed.has(slot)) throw new WorkbookError("operation-conflict", "该来源还有其他公式在使用，无法撤销登记。");
      return undefined;
    });
  }
}
