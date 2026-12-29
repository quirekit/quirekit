import { v4 as uuid } from "uuid";
import type { DataOperation, DataRecord } from "@quirekit/data-view";
import type { QuireKitMenuEntry } from "@quirekit/ui";

/** @param en - English controls. @returns Reversible record actions in both table and board views. */
export function dataRecordActions(en = false): QuireKitMenuEntry[] {
  return [
    {value:"duplicate",label:en ? "Duplicate record" : "创建记录副本",icon:"files"},
    {value:"delete",label:en ? "Delete record" : "删除记录",icon:"trash",tone:"danger"}
  ];
}

/** @param action - Menu intent. @param record - Complete record, including hidden fields.
 * @returns One operation with independent multi-select values, or no operation for an unknown intent. */
export function dataRecordOperation(action: string, record: DataRecord): DataOperation | undefined {
  if (action === "delete") return {type:"delete-record",recordId:record.id};
  if (action !== "duplicate") return;
  const values = Object.fromEntries(Object.entries(record.values).map(([id,value]) => [id, Array.isArray(value) ? [...value] : value]));
  return {type:"insert-record",record:{id:uuid(),values}};
}

/**
 * @param owner - Surviving record action, table footer or board element.
 * @param id - Newly inserted record, or null after deletion.
 * Restore keyboard navigation after the host accepts a record edit, respecting deliberate focus elsewhere.
 */
export function restoreDataRecordFocus(owner: Element | null, id: string | null): void {
  const scope = owner?.closest(".dv-workspace"), document = scope?.ownerDocument;
  if (!scope?.isConnected || !document) return;
  const active = document.activeElement;
  if (active && active !== document.body && !scope.contains(active) && !active.closest('[role="menu"]')) return;
  const buttons = [...scope.querySelectorAll<HTMLButtonElement>("button[data-dv-record-id]")];
  const target = buttons.find(button => button.dataset.dvRecordId === id) ?? buttons[0] ?? scope.querySelector<HTMLButtonElement>("[data-dv-add-record]");
  target?.focus();
}

/** Maximum number of adjacent groups rendered by a board. */
export const boardColumnLimit = 8;
/** Maximum records rendered in one lane before paging. */
export const boardCardLimit = 50;

/** @param groups - Query results for the active card page. @param page - Horizontal page to show.
 * @returns The bounded visible columns and separate navigation states for columns and cards. */
export function dataBoardPage<T extends {nextOffset: number | null}>(groups: readonly T[], page: number) {
  const start = page * boardColumnLimit, columns = groups.slice(start,start + boardColumnLimit);
  return {columns, paged:groups.length > boardColumnLimit, nextColumns:start + boardColumnLimit < groups.length,
    nextCards:columns.some(group => group.nextOffset !== null)};
}
