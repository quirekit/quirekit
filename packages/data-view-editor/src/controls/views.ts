import type { DataBoardView, DataSet, DataView } from "@quirekit/data-view";
import type { QuireKitActionMenuEntry, QuireKitMenuEntry } from "@quirekit/ui";

/** @param data - Complete source. @param view - Authored projection. @param en - English controls.
 * @returns Stable field menu, including fields currently hidden by the user. */
export function viewSortActions(data: DataSet, view: DataView, en = false): readonly QuireKitActionMenuEntry[] {
  return [
    ...data.fields.filter(field => field.type !== "multiSelect").map(field => ({
      value: field.id, label: field.name, kind: "branch" as const, children: [
        {kind: "command" as const, value: `asc:${field.id}`, label: en ? "Ascending" : "升序", icon: "arrowDownAZ"},
        {kind: "command" as const, value: `desc:${field.id}`, label: en ? "Descending" : "降序", icon: "arrowDownZA"}
      ]
    })),
    {kind: "command", value: "clear", label: en ? "Clear sort" : "恢复默认排序", disabled: !view.query.sort.length}
  ];
}

/** @param view - Original projection. @param value - Menu action. @returns A single sort key or the default order. */
export function sortDataView(view: DataView, value: string): DataView {
  const direction = value.startsWith("asc:") ? "asc" : "desc";
  return {...view, query: {...view.query, sort: value === "clear" ? [] : [
    {fieldId: value.slice(direction.length + 1), direction, nulls: "last"}
  ]}};
}

/** @param view - Current projection. @param en - English controls. @returns Supported appearance actions. */
export function viewAppearance(view: DataView, en = false): readonly QuireKitMenuEntry[] {
  return view.type === "table" ? [
    {value: "density", label: en ? "Row height" : "行高", kind: "radio-group", selectedValue: view.density ?? "standard", children: [
      {value: "compact", label: en ? "Compact" : "紧凑"}, {value: "standard", label: en ? "Standard" : "标准"},
      {value: "comfortable", label: en ? "Comfortable" : "宽松"}
    ]}
  ] : [
    {value: "labels", label: en ? "Show field names" : "显示字段名称", checked: view.showFieldNames !== false},
    {value: "expand", label: en ? "Expand all groups" : "展开全部分组", disabled: !view.collapsedGroups?.length}
  ];
}

/** @param view - Existing view. @param value - Appearance choice. @returns Precisely one authored presentation change. */
export function changeViewAppearance(view: DataView, value: string): DataView {
  if (view.type === "table") return value === "compact" || value === "comfortable" || value === "standard" ? {...view, density: value} : view;
  return value === "labels" ? {...view, showFieldNames: view.showFieldNames === false} : {...view, collapsedGroups: []};
}

/** @param view - Board. @param group - Group ID, including the unassigned lane. @returns Board with the chosen lane toggled. */
export function toggleBoardGroup(view: DataBoardView, group: string | null): DataBoardView {
  const ids = view.collapsedGroups ?? [];
  return {...view, collapsedGroups: ids.includes(group) ? ids.filter(id => id !== group) : [...ids, group]};
}

/** @param view - Projection. @param id - Field. @param step - Move one position or change visibility.
 * @returns Updated field order, preserving hidden fields and record contents. */
export function changeViewField(view: DataView, id: string, step: boolean | number): DataView {
  const ids = [...view.visibleFieldIds], index = ids.indexOf(id);
  if (typeof step === "boolean") {
    if (step && index === -1) ids.push(id);
    if (!step && index !== -1) ids.splice(index, 1);
  } else {
    const target = index + step;
    if (index < 0 || target < 0 || target >= ids.length) return view;
    [ids[index], ids[target]] = [ids[target]!, ids[index]!];
  }
  return {...view, visibleFieldIds: ids};
}
