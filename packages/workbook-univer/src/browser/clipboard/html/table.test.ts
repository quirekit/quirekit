// @vitest-environment happy-dom

import { expect, it, vi } from "vitest";
import { openWorkbook, parseWorkbookRange, type WorkbookCommandCall } from "@quirekit/workbook";
import { openUniverWorkbookCalculation } from "../../../calculation";
import { bindGridClipboard } from "../../clipboard";
import { copyGridClipboard } from "../payload";
import { markGridNativeClipboard, readGridNativeCopy } from "../native-copy";

/** @param html - Fragment supplied by another document. @param text - Optional lossy browser representation.
 * @param address - Top left cell or selected rectangle.
 * @returns Workbook values after the keyboard paste and the original error, if any. */
async function paste(html: string, text = "", address = "A1") {
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "ledger", name: "Orders", sheets: [
    { id: "orders", name: "Orders", cells: [{ row: 2, column: 1, input: { kind: "value", value: "保留" } }] }
  ] });
  const parent = document.createElement("div");
  const onEdit = vi.fn<(commands: readonly WorkbookCommandCall[]) => void>(), onError = vi.fn();
  const range = parseWorkbookRange("orders", address);
  const binding = bindGridClipboard({ parent, workbook, onEdit, onError, onSelection: vi.fn(), onHistory: vi.fn() }, () => ({ range }));
  try {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/html", html);
    if (text) clipboardData.setData("text/plain", text);
    parent.dispatchEvent(new ClipboardEvent("paste", { clipboardData, cancelable: true }));
    const commands = onEdit.mock.calls[0]?.[0];
    if (commands) await workbook.commit(workbook.prepare({ baseRevision: 0, operationId: "paste", commands }).id);
    const rows = Array.from({ length: 3 }, (_, row) => Array.from({ length: 4 }, (_, column) =>
      workbook.readCell({ sheetId: "orders", row, column }).input));
    const format = workbook.readFormat({ sheetId: "orders", row: 1, column: 1 });
    return { rows, format, revision: workbook.revision, error: onError.mock.calls[0]?.[0]?.message };
  } finally { binding.dispose(); await workbook.close(); }
}

/** @param value - Cell value. @returns Expected literal input. */
function literal(value: string | number) { return { kind: "value", value }; }

it("keeps table cells, entities and line breaks when text/plain loses the column positions", async () => {
  const html = `<html><body><!--StartFragment--><table><thead><tr>
    <th>编号</th><th>说明</th><th>金额</th></tr></thead>
    <tbody><tr><td><b>0007</b></td><td>甲 &amp; <a href="https://example.invalid/">乙</a><br>二期</td>
      <td>12.5</td></tr></tbody></table><!--EndFragment--></body></html>`;
  const result = await paste(html, "编号\t说明\t金额\n0007\t甲 & 乙\n二期\t12.5");
  expect(result.rows).toEqual([
    [literal("编号"), literal("说明"), literal("金额"), null],
    [literal("0007"), literal("甲 & 乙\n二期"), literal(12.5), null],
    [null, literal("保留"), null, null]
  ]);
  expect(result.revision).toBe(1);
  expect(result.format.wrap).toBe(true);
});

it("accepts HTML only, maps row and column spans and keeps formula-looking labels literal", async () => {
  const result = await paste(`<table><tr><th rowspan="2">华东</th><th colspan="2">应收</th><td>=1+2</td></tr>
    <tr><td>3539610833608303163</td><td>'007</td><td>60</td></tr></table>`);
  expect(result.rows.slice(0, 2)).toEqual([
    [literal("华东"), literal("应收"), null, literal("=1+2")],
    [null, literal("3539610833608303163"), literal("'007"), literal(60)]
  ]);
  expect(result.revision).toBe(1);
});

it("preserves wrapped lines and tabs without importing hidden rows, styles or executable content", async () => {
  const result = await paste(`<table><tr hidden><td>hidden</td></tr><tr style="display:none"><td>hidden</td></tr>
    <tr><td><div>第一段</div><div>第二段</div></td><td><pre>  A\tB</pre></td>
    <td><span>安全</span><script>void 0</script><style>b{color:red}</style><span hidden>hidden</span></td></tr></table>`);
  expect(result.rows[0]).toEqual([literal("第一段\n第二段"), literal("  A\tB"), literal("安全"), null]);
});

it("repeats the complete source across a selected rectangle", async () => {
  const result = await paste("<table><tr><td>01</td><td>30</td></tr></table>", "", "A1:D2");
  expect(result.rows.slice(0, 2)).toEqual(Array(2).fill([literal("01"), literal(30), literal("01"), literal(30)]));
  expect(result.revision).toBe(1);
});

it.each([
  '<tr><td colspan="2">覆盖</td></tr>',
  '<tr><td rowspan="2">甲</td><td>乙</td></tr><tr></tr>'
])("protects existing values under implicit slots in %s", async rows => {
  const result = await paste("<table>" + rows + "</table>", "覆盖", rows.includes("colspan") ? "A3" : "A2");
  expect(result.revision).toBe(0);
  expect(result.error).toMatch(/已有内容/);
  expect(result.rows[2]![1]).toEqual(literal("保留"));
});

it("distinguishes explicit empty cells from gaps and clears only the selected contents", async () => {
  const result = await paste("<table><tr><td>新</td><td></td></tr></table>", "", "A3");
  expect(result.rows[2]).toEqual([literal("新"), null, null, null]);
  expect(result.revision).toBe(1);
});

it.each([
  '<p>订单说明</p><table><tr><td>A</td></tr></table>',
  '<table><tr><td><img src="https://example.invalid/non-text.png"></td></tr></table>',
  '<table><tr><td><table><tr><td>1</td></tr></table></td></tr></table>',
  '<table><tr><td>A</td></tr></table><table><tr><td>B</td></tr></table>',
  '<table><tr><td colspan="100001">A</td></tr></table>',
  '<table><tr><td rowspan="2">A</td></tr><tr><td rowspan="5">B</td></tr></table>'
])("does not flatten ambiguous or oversize table data into a destructive paste (%s)", async html => {
  const result = await paste(html, "a\tb\nc\td", "A2");
  expect(result.revision).toBe(0);
  expect(result.error).toBeTruthy();
});

it("uses ordinary TSV for a non-table fragment", async () => {
  const result = await paste("<p>Notes</p>", "0012\t=3+2");
  expect(result.rows[0]).toEqual([literal("0012"), { kind: "formula", formula: "=3+2" }, null, null]);
});

it("does not erase neighbours of a short TSV row, but accepts an explicit trailing tab", async () => {
  const short = await paste("", "A\tB\nC", "A2");
  expect(short.revision).toBe(0);
  expect(short.error).toMatch(/已有内容/);
  const full = await paste("", "A\tB\nC\t", "A2");
  expect(full.revision).toBe(1);
  expect(full.rows[2]).toEqual([literal("C"), null, null, null]);
});

it("writes one interoperable HTML table without exposing formulas, hidden data or markup", async () => {
  const workbook = await openWorkbook({ version: 1, revision: 0, id: "ledger", name: "Orders", sheets: [
    { id: "orders", name: "Orders", cells: [
      { row: 0, column: 0, input: { kind: "value", value: "<b>&\n0021" } },
      { row: 0, column: 1, input: { kind: "formula", formula: "=10+2" } },
      { row: 1, column: 1, input: { kind: "value", value: "not shared" } }
    ] }
  ] }, { calculation: openUniverWorkbookCalculation });
  try {
    const payload = copyGridClipboard([parseWorkbookRange("orders", "A1:B1")], workbook, 10);
    const html = markGridNativeClipboard(document, payload);
    const template = document.createElement("template");
    template.innerHTML = html;
    expect(template.content.querySelectorAll("tr td")).toHaveLength(2);
    expect(template.content.querySelector("td")?.innerHTML).toContain("&lt;b&gt;&amp;<br>0021");
    expect(template.content.querySelector("td:last-child")?.textContent).toBe("12");
    expect(html).not.toMatch(/=10\+2|not shared|<b>/);
    expect(readGridNativeCopy(document, html, payload.text)).toBe(payload.data);
    expect(readGridNativeCopy(document, html, "other")).toBe("");
  } finally { await workbook.close(); }
});
