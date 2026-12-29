import type { DataField, DataOperation, DataOption, DataTableView } from "@quirekit/data-view";
import type { QuireKitMenuEntry } from "@quirekit/ui";

/** @param field - Selected column. @param view - Current explicit sort and summaries.
 * @param canEdit - Underlying dataset authority. @param en - English labels. @returns Shared column menu. */
export function dataFieldMenu(field: DataField, view: DataTableView, canEdit: boolean, en = false): readonly QuireKitMenuEntry[] {
  const sorted = view.query.sort.some(item => item.fieldId === field.id);
  return [
    {value:"edit",label:en ? "Edit field" : "编辑字段",icon:"edit",disabled:!canEdit},
    ...field.type !== "multiSelect" ? [
      {value:"asc",label:en ? "Sort ascending" : "升序排列",icon:"arrowUp"},
      {value:"desc",label:en ? "Sort descending" : "降序排列",icon:"arrowDown"}] : [],
    ...sorted ? [{value:"unsort",label:en ? "Clear column sort" : "取消此列排序"}] : [],
    {value:"hide",label:en ? "Hide field" : "隐藏字段",icon:"eyeOff"},
    {value:"summary",label:en ? "Summary" : "列统计",kind:"submenu",children:[
      {value:"summary-kind",label:"",kind:"radio-group",selectedValue:view.summaries?.[field.id] ?? "none",children:[
        {value:"none",label:en ? "None" : "不显示统计"},{value:"count",label:en ? "Count values" : "非空计数"},
        ...field.type === "number" ? [{value:"sum",label:en ? "Sum" : "求和"},{value:"average",label:en ? "Average" : "平均值"}] : []
      ]}
    ]}
  ];
}

/** @param view - Current projection. @param fieldId - Chosen field. @param value - Column action key.
 * @returns Updated view preserving independent sort and summary preferences. */
export function changeDataColumn(view: DataTableView, fieldId: string, value: string): DataTableView {
  if (value === "hide") return {...view,visibleFieldIds:view.visibleFieldIds.filter(id => id !== fieldId)};
  if (value === "asc" || value === "desc" || value === "unsort") {
    const rest = view.query.sort.filter(item => item.fieldId !== fieldId);
    return {...view,query:{...view.query,sort:value === "unsort" ? rest : [{fieldId,direction:value,nulls:"last"},...rest]}};
  }
  const summaries = {...view.summaries};
  if (value === "none") delete summaries[fieldId];
  else if (value === "count" || value === "sum" || value === "average") summaries[fieldId] = value;
  else return view;
  return {...view,summaries};
}

/** @param en - Use English labels. @returns All portable field kinds. */
export function dataFieldTypes(en = false) {
  return [
    {value:"text",label:en ? "Text" : "文本"}, {value:"number",label:en ? "Number" : "数字"},
    {value:"boolean",label:en ? "Boolean" : "布尔值"}, {value:"date",label:en ? "Date" : "日期"},
    {value:"datetime",label:en ? "Time with zone" : "时间（含时区）"}, {value:"singleSelect",label:en ? "Single choice" : "单选"},
    {value:"multiSelect",label:en ? "Multiple choice" : "多选"}
  ];
}

/**
 * @param original - Existing schema or new field.
 * @param id - Stable field identity.
 * @param name - User-supplied name.
 * @param type - Desired schema.
 * @param options - Choice records preserving IDs independently of their labels.
 * @returns One typed operation preserving extension metadata without obsolete options.
 */
export function dataFieldOperation(original: DataField | undefined, id: string, name: string, type: DataField["type"], options: readonly DataOption[]): DataOperation {
  const {options:_old,...common} = {...original,id,name:name.trim(),options:undefined};
  const field: DataField = type === "singleSelect" || type === "multiSelect" ? {...common,type,options} : {...common,type};
  return original ? {type:"replace-field",field} : {type:"add-field",field,defaultValue:null};
}
