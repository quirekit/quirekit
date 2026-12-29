/** @param en - Whether the host locale is English. @returns Reusable interface copy, independent of authored field names and records. */
function messages(en: boolean) {
  /** @param count - Current number of visible or total rows. @returns Localized record count. */
  const records = (count: number) => en ? count + (count === 1 ? " record" : " records") : count + " 条记录";
  /** @param count - Current number of data fields. @returns Localized field count. */
  const fieldCount = (count: number) => en ? count + (count === 1 ? " field" : " fields") : count + " 个字段";
  return {
    en, records, fieldCount,
    /** @param count - Current result size. @returns Localized matching record count. */
    matchingRecords: (count: number) => en ? count + (count === 1 ? " matching record" : " matching records") : count + " 条匹配记录",
    /** @param rows - All loaded records. @param columns - All fields. @returns The same summary for standalone and embedded layouts. */
    summary: (rows: number, columns: number) => records(rows) + " · " + fieldCount(columns),
    yes: en ? "Yes" : "是",
    no: en ? "No" : "否",
    empty: en ? "Empty" : "空白",
    edit: en ? "Edit " : "编辑",
    done: en ? "Done" : "完成",
    unset: en ? "Unset" : "未设置",
    dataView: en ? "Data view" : "多维表格",
    documentChanged: en ? "The document changed. Reopen this table." : "文档已发生变化，请关闭后重新打开。",
    editField: en ? "Edit field" : "编辑字段",
    addField: en ? "Add field" : "添加字段",
    deleteField: en ? "Delete field" : "删除字段",
    cancel: en ? "Cancel" : "取消",
    saveField: en ? "Save field" : "保存字段",
    createField: en ? "Create field" : "创建字段",
    fieldName: en ? "Field name" : "字段名称",
    missingName: en ? "Enter a field name." : "请输入字段名称。",
    fieldPlaceholder: en ? "Owner, due date…" : "例如：负责人、截止日期",
    fieldType: en ? "Field type" : "字段类型",
    option: en ? "Option " : "选项 ",
    removeOption: en ? "Remove option " : "删除选项 ",
    optionColor: en ? " color" : " 颜色",
    label: en ? "Label" : "标签",
    newOption: en ? "New option" : "新选项",
    addOption: en ? "Add option" : "添加选项",
    typeHint: en ? "Existing values must match the new type." : "修改类型时，现有值需符合新类型。",
    createHint: en ? "New fields appear in the current view." : "创建后自动显示在当前视图。",
    matchAll: en ? "Match all conditions" : "所有条件均满足",
    filterField: en ? "Field" : "筛选字段",
    condition: en ? "Condition" : "筛选条件",
    filterValue: en ? "Value" : "筛选值",
    filterPlaceholder: en ? "Enter a value" : "输入筛选值",
    addCondition: en ? "Add condition" : "添加条件",
    filter: en ? "Filter" : "筛选",
    fields: en ? "Fields" : "字段",
    sortBy: en ? "Sort by" : "排序设置",
    sort: en ? "Sort" : "排序",
    show: en ? "Show " : "显示",
    editColumn: en ? "Edit " : "编辑字段：",
    moveUp: en ? "Move up " : "上移",
    moveDown: en ? "Move down " : "下移",
    viewOptions: en ? "View options" : "视图外观",
    appearance: en ? "Appearance" : "外观",
    groupCards: en ? "Group cards" : "看板分组",
    group: en ? "Group" : "分组",
    groupBy: en ? "Group by" : "看板分组字段",
    untitled: en ? "Untitled" : "未命名",
    recordActionsFor: en ? "Record actions " : "记录操作：",
    recordDetailsFor: en ? "Record details " : "查看记录：",
    expand: en ? "Expand " : "展开分组：",
    collapse: en ? "Collapse " : "折叠分组：",
    addToGroup: en ? " Add record" : " 新增记录",
    dragCard: en ? "Drag to another column" : "拖动卡片到另一列",
    noRecords: en ? "No records" : "暂无记录",
    addCardToGroup: en ? " Add card" : " 新增卡片",
    addRecord: en ? "Add record" : "新增记录",
    previousCards: en ? "Previous cards" : "上一页卡片",
    nextCards: en ? "Next cards" : "下一页卡片",
    recordDetails: en ? "Record details" : "记录详情",
    fieldMenu: en ? "Field menu: " : "字段菜单：",
    recordActions: en ? "Record actions" : "记录操作",
    pixels: en ? " pixels" : " 像素",
    noMatches: en ? "No matches" : "没有匹配记录",
    recordPages: en ? "Record pages" : "数据记录分页",
    saveError: en ? "Could not save. Edit the record and retry." : "未能保存，请重新编辑。",
    search: en ? "Search records" : "搜索记录",
    switchView: en ? "Switch view" : "切换视图",
    undo: en ? "Undo" : "撤销",
    redo: en ? "Redo" : "重做",
    externalNotice: en ? "Read-only snapshot. Only view settings can be saved." : "外部数据以只读快照展示；应用仅保存视图配置。",
    loading: en ? "Loading…" : "正在加载数据…",
    snapshotRequired: en ? "A consistent snapshot is required." : "当前工作区需要完整且版本一致的只读快照。",
    workspace: en ? "Data view workspace" : "多维表格工作区",
    sourceRetained: en ? "Source retained" : "数据源引用已保留",
    close: en ? "Close" : "关闭",
    apply: en ? "Apply" : "应用",
    unassigned: en ? "Unassigned" : "未分组",
    currentFilters: en ? "Active filters" : "当前筛选条件",
    fieldVisibility: en ? "Field visibility and order" : "字段显示与顺序",
    optionPlaceholder: en ? "To do, in progress…" : "例如：待办、进行中",
    noPageRecords: en ? "No records on this page" : "本页没有记录",
    all: en ? "All" : "全部",
    readOnly: en ? "Read-only" : "只读",
    immediate: en ? "Edits update the current data" : "修改同步到当前数据",
    untitledRecord: en ? "Untitled record" : "未命名记录",
    providerMissing: en ? "The source reference is retained. A data provider is required to load it." : "外部数据引用已保留，需要宿主配置数据源后加载。",
    colon: en ? ": " : "：",
    stats: en ? {count:"Count",sum:"Sum",average:"Average"} : {count:"非空",sum:"合计",average:"平均"},
    /** @param field - Authored column title. @returns Accessible resize instruction. */
    resize: (field: string) => en ? `Resize ${field} column` : `调整${field}列宽`,
    /** @param page - One-based page. @param limit - Items per column. @returns Board paging status. */
    cardPage: (page: number, limit: number) => en ? `Page ${page} · ${limit} per column` : `每列第 ${page} 页 · 每页 ${limit} 条`,
    /** @param limit - Columns per page. @returns Caption for the previous window of groups. */
    previousColumns: (limit: number) => en ? `Previous ${limit} columns` : `前 ${limit} 列`,
    /** @param limit - Columns per page. @returns Caption for the next window of groups. */
    nextColumns: (limit: number) => en ? `Next ${limit} columns` : `后 ${limit} 列`
  } as const;
}

const english = messages(true), chinese = messages(false);

/** @param en - English interface requested by the host locale. @returns The same immutable catalog for each component adapter. */
export function dataViewMessages(en = false) {
  return en ? english : chinese;
}
