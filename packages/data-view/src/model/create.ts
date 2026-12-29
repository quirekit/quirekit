import type { DataViewEmbed } from "./types";
import { requireData } from "../validation/error";

/** Starter field, option and view names in Chinese and English. */
const starterNames = {
  zh: { title: "名称", status: "状态", todo: "待办", doing: "进行中", done: "完成", table: "表格", board: "看板" },
  en: { title: "Name", status: "Status", todo: "To do", doing: "In progress", done: "Done", table: "Table", board: "Board" }
} as const;

/** Creates a small portable dataset for consumers and acceptance scenarios.
 * @param id - New embed identity.
 * @param locale - Interface language naming the starter fields and views; English for `en` tags, Chinese otherwise.
 * @returns Independent table and board over the same records.
 */
export function createDataView(id: string, locale?: string): DataViewEmbed {
  requireData(typeof id === "string" && id.length > 0 && id.length <= 240, "$.id", "Expected a fresh identity of 1–240 characters");
  const names = /^en\b/iu.test(locale ?? "") ? starterNames.en : starterNames.zh;
  return {
    format: "quirekit-data-view", version: 1, id,
    source: { kind: "inline", dataset: {
      format: "quirekit-dataset", version: 1, id: `${id}:data`, revision: `${id}:initial`, primaryFieldId: "title",
      fields: [
        { id: "title", name: names.title, type: "text" },
        { id: "status", name: names.status, type: "singleSelect", options: [
          { id: "todo", label: names.todo, color: "neutral" }, { id: "doing", label: names.doing, color: "info" }, { id: "done", label: names.done, color: "success" }
        ] }
      ], records: []
    } },
    views: [
      { id: "table", name: names.table, type: "table", visibleFieldIds: ["title", "status"], query: { sort: [] } },
      { id: "board", name: names.board, type: "board", groupBy: "status", visibleFieldIds: ["title"], query: { sort: [] } }
    ], defaultViewId: "table"
  };
}
