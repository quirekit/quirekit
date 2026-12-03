import { WorkbookError } from "../../../model/error";
import { workbookPivotKey } from "../cache";
import { projectWorkbookPivotFields, workbookPivotAxisMembers } from "../projection";
import type { WorkbookPivotTable } from "../types";
import { copyWorkbookPivotAxisFieldRef, isWorkbookPivotBranch, workbookPivotAxisFieldKey } from "./fields";
import type { WorkbookPivotCollapsedItems, WorkbookPivotExpansion } from "./types";

/** @param table - Report before the edit. @param expansion - Desired state of a member or its whole field.
 * @returns A sparse field-item map while leaving the saved source records untouched. */
export function changeWorkbookPivotExpansion(table: WorkbookPivotTable, expansion: WorkbookPivotExpansion): readonly WorkbookPivotCollapsedItems[] {
  if (!isWorkbookPivotBranch(table, expansion)) throw new WorkbookError("invalid-input", "请选择具有下级分组的数据透视表字段。");
  const { item, expanded } = expansion;
  const ref = copyWorkbookPivotAxisFieldRef(expansion);
  const key = workbookPivotAxisFieldKey(expansion);
  const prior = table.collapsedItems?.find(entry => workbookPivotAxisFieldKey(entry) === key);
  const others = table.collapsedItems?.filter(entry => entry !== prior) ?? [];
  if (expanded && item === undefined) return others;

  const { nativeFields, member } = projectWorkbookPivotFields(table.cache, table);
  const available = workbookPivotAxisMembers(table.cache, nativeFields.get(key)!, member);
  const selected = new Map(prior?.items.map(value => [workbookPivotKey(value), value]));
  if (item === undefined) return [...others, { ...ref, items: [...available.values()] }];
  const memberKey = workbookPivotKey(item);
  const value = available.get(memberKey);
  if (value === undefined) throw new WorkbookError("invalid-input", "数据透视表的成员已不在缓存中。");
  if (expanded) selected.delete(memberKey);
  else selected.set(memberKey, value);
  return selected.size ? [...others, { ...ref, items: [...selected.values()] }] : others;
}
