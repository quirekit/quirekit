import type { QuireAiBlockChild, QuireAiCapability } from "@quirekit/ai-contract";
import type { Node } from "@quirekit/pm";
import { createWordTableNode } from "../../commands/insert";
import { describePendingWordTable, isWholeWordTablePending, notePendingWordTableCell } from "./pending";

/**
 * Table facts: a size label with cells listed beneath and creation from rows of text; the table
 * commands describe structure and formatting changes.
 */
export const wordTableAiCapabilities: readonly QuireAiCapability[] = [{
  // A table whose every row is a tracked deletion is removed pending review.
  kind: "removal",
  removed: node => node.type.name === "wordTable" && isWholeWordTablePending(node, "node-deletion")
}, {
  kind: "block",
  node: "wordTable",
  label: node => {
    let columns = 0;
    node.forEach(row => { columns = Math.max(columns, row.childCount); });
    // Naming the pending rows and columns keeps the model from making the same change again.
    const pending = describePendingWordTable(node);
    // The current style, so a request for it is seen as already done.
    const style = typeof node.attrs.tableStyle === "string" && node.attrs.tableStyle !== "" ? ` 样式 ${node.attrs.tableStyle}` : "";
    return `表格 ${node.childCount}×${columns}${style}${pending === "" ? "" : `（待审阅：${pending}，接受后生效）`}`;
  },
  children: node => {
    const cells: QuireAiBlockChild[] = [];
    node.forEach((row, rowOffset, rowIndex) => row.forEach((cell, cellOffset, cellIndex) => {
      cells.push({ node: cell, offset: rowOffset + 1 + cellOffset, caption: `(${rowIndex + 1},${cellIndex + 1})${notePendingWordTableCell(node, row, cell)}`, owners: [row] });
    }));
    return cells;
  },
  create: {
    key: "table",
    description: "A table given as rows of cell texts, such as [[\"名称\",\"数量\"],[\"苹果\",\"3\"]]; inline markup allowed, and a line break starts another paragraph in the same cell, so one cell can hold a name, a title and contact lines.",
    schema: {
      type: "array", minItems: 1, maxItems: 200,
      items: { type: "array", minItems: 1, maxItems: 30, items: { type: "string" } }
    },
    build: (value, schema) => {
      const rows = value as readonly (readonly string[])[];
      const columnCount = Math.max(...rows.map(row => row.length));
      const result = createWordTableNode(schema, {
        rowCount: rows.length,
        columnCount,
        cellContents: rows.flatMap(row => Array.from({ length: columnCount }, (_, index) =>
          (row[index] ?? "").split("\n").map(text => ({ type: "paragraph", content: text.length > 0 ? [{ type: "text", text }] : [] }))))
      });
      if (!result.ok) throw new TypeError("The table could not be built.");
      return result.value;
    }
  }
}];
