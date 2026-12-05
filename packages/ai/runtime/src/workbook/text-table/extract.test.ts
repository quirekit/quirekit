import { describe, expect, it, vi } from "vitest";
import { extractWorkbookTextTable } from "./extract";

const source = ["编号0007，标记=1+1，金额12.5", "编号0008，金额20"];
const headers = ["编号", "标记", "金额"];
const signal = new AbortController().signal;

describe("workbook text extraction", () => {
  it("sends only approved source text and preserves exact literal fields", async () => {
    const table = { headers, rows: [["0007", "=1+1", "12.5"], ["0008", null, "20"]] };
    const complete = vi.fn(async () => ({ text: JSON.stringify(table) }));
    await expect(extractWorkbookTextTable({ complete }, source, headers, signal)).resolves.toEqual(table);
    expect(complete).toHaveBeenCalledWith({
      system: expect.any(String), prompt: JSON.stringify({ texts: source, headers }), signal
    });
  });

  it.each([
    { headers, rows: [["0007", "=1+1"]] },
    { headers, rows: [["0007", "=1+1", "300"]] },
    { headers, rows: [["0007", "=1+1", 12.5]] },
    { headers: ["编号", "标记", "单价"], rows: [["0007", "=1+1", "12.5"]] },
    { headers, rows: [[null, null, null]] }
  ])("rejects an ungrounded or malformed preview", async output => {
    const complete = async () => ({ text: JSON.stringify(output) });
    await expect(extractWorkbookTextTable({ complete }, source, headers, signal)).rejects.toThrow("无法组成有效的表格");
  });

  it("does not send invalid or canceled requests", async () => {
    const complete = vi.fn(async () => ({ text: "" }));
    await expect(extractWorkbookTextTable({ complete }, source, ["编号", "编号"], signal)).rejects.toThrow("表头");
    await expect(extractWorkbookTextTable({ complete }, source, headers, AbortSignal.abort())).rejects.toMatchObject({ name: "AbortError" });
    expect(complete).not.toHaveBeenCalled();
  });
});
