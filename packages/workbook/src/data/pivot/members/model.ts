import { WorkbookError } from "../../../model/error";
import { copyWorkbookPivotValue, maximumWorkbookPivotCells, workbookPivotKey } from "../cache";
import type { WorkbookPivotMemberGrouping, WorkbookPivotMemberLevel } from "./types";

/** @param fields - Untrusted per-field settings. @param axes - Source fields on the row or column axes.
 * @returns Immutable group definitions validated independently of the latest source records. */
export function copyWorkbookPivotMemberGroups(fields: readonly WorkbookPivotMemberGrouping[],
  axes: readonly number[]): readonly WorkbookPivotMemberGrouping[] {
  if (fields.length > axes.length || new Set(fields.map(({ field }) => field)).size !== fields.length) {
    throw new WorkbookError("invalid-input", "每个行列字段只能设置一套自定义分组。");
  }
  let remaining = maximumWorkbookPivotCells;

  /** @param level - One proposed dimension. @returns Its detached, bounded membership and display order. */
  function copyLevel({ caption, groups, order }: WorkbookPivotMemberLevel): WorkbookPivotMemberLevel {
    if (!groups.length) throw new WorkbookError("invalid-input", "每一级自定义分组需要至少一个组。");
    remaining -= (order?.length ?? 0) + groups.reduce((sum, group) => sum + group.members.length, 0);
    if (remaining < 0) throw new WorkbookError("resource-limit", "自定义分组成员超过数据透视表的上限。");
    const names = new Set<string>(), assigned = new Set<string>();
    const selected = groups.map(group => {
      const name = groupName(group.name), key = workbookPivotKey(name);
      if (names.has(key) || !group.members.length) throw new WorkbookError("invalid-input", "每个自定义组需要不同的名称及至少一个成员。");
      names.add(key);
      const members = group.members.map(value => {
        const scalar = copyWorkbookPivotValue(value), member = workbookPivotKey(scalar);
        if (assigned.has(member)) throw new WorkbookError("invalid-input", "同一个成员只能加入一个自定义组。");
        assigned.add(member);
        return scalar;
      });
      if (members.length === 1 && workbookPivotKey(members[0]!) === key) {
        throw new WorkbookError("invalid-input", "单成员组的名称需要与原值区分。");
      }
      return Object.freeze({ name, members: Object.freeze(members) });
    });
    const saved = order?.map(copyWorkbookPivotValue);
    if (saved && new Set(saved.map(workbookPivotKey)).size !== saved.length) throw new WorkbookError("invalid-input", "无效的自定义分组顺序。");
    return Object.freeze({ groups: Object.freeze(selected), ...(caption !== undefined && { caption: groupName(caption) }),
      ...(saved?.length && { order: Object.freeze(saved) }) });
  }

  return Object.freeze([...fields].sort((left, right) => left.field - right.field).map(group => {
    const { field, showMembers, parents } = group;
    if (!axes.includes(field) || showMembers !== undefined && typeof showMembers !== "boolean") {
      throw new WorkbookError("invalid-input", "请为有效的行列字段设置自定义分组。");
    }
    return Object.freeze({ field, ...copyLevel(group), ...(showMembers === false && { showMembers }),
      ...(parents?.length && { parents: Object.freeze(parents.map(copyLevel)) }) });
  }));
}

/** @param value - User or producer caption. @returns A native PivotTable name without control characters. */
function groupName(value: string): string {
  const name = typeof value === "string" ? value.trim() : "";
  if (!name || name.length > 255 || /[\u0000-\u001f]/u.test(name)) throw new WorkbookError("invalid-input", "请输入有效的分组名称。");
  return name;
}
