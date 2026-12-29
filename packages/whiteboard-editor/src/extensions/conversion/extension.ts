import { workspaceService } from "../../plugin";
import { insertData, mermaidSource } from "./insert";
import { chart, table } from "./chart";

export const Conversion = workspaceService("conversion", {
  chart,
  rows: text => table(text)?.labels.length ?? 0,
  /** @param board - Active workspace. @param add - Publish a command. @param root - Primary selection. */
  commands(board, add, root) {
    const t = board.t.bind(board);
    add("mermaid", t("插入 Mermaid 图表", "Insert Mermaid diagram"), () => insertData(board, "mermaid"));
    if (root && !root.locked && mermaidSource(root))
      add("editDiagram", t("编辑 Mermaid 源码", "Edit Mermaid source"), () => insertData(board, "mermaid", root));
    add("bar", t("从表格插入柱状图", "Bar chart from table"), () => insertData(board, "bar"));
    add("line", t("从表格插入折线图", "Line chart from table"), () => insertData(board, "line"));
    add("radar", t("从表格插入雷达图", "Radar chart from table"), () => insertData(board, "radar"));
  },
  /** @param file - Size-checked XMind or JSON file. @returns Validated topic trees. */
  async read(file) {
    if (/\.xmind$/i.test(file.name)) {
      const { importXmindFile } = await import("@quirekit/mind-map/xmind");
      return (await importXmindFile(new Uint8Array(await file.arrayBuffer()))).sheets.map(sheet => sheet.document);
    }
    return [(await import("@quirekit/mind-map")).parseMindMap(await file.text())];
  },
  /** @param doc - Semantic projection. @param format - Requested interchange. @returns Encoded download. */
  async write(doc, format) {
    if (format === "xmind") {
      const { exportXmindFile } = await import("@quirekit/mind-map/xmind");
      return new Blob([new Uint8Array((await exportXmindFile(doc)).bytes)], { type: "application/octet-stream" });
    }
    return new Blob([(await import("@quirekit/mind-map")).serializeMindMap(doc)], { type: "application/json" });
  }
});
