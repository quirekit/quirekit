import { describe, expect, it, vi } from "vitest";
import { recognizeWorkbookScan } from "./recognition";

const image = { mimeType: "image/png" as const, data: "AAAA" };
const signal = new AbortController().signal;

describe("spreadsheet image recognition", () => {
  it("keeps literal identifiers, marks uncertain cells, and sends only the selected image", async () => {
    const complete = vi.fn(async () => ({ text: JSON.stringify({
      headers: ["订单号", "金额", "说明"], rows: [["0007", "12.5", "=2+2"], [null, "50", "未付"]],
      uncertain: [[1, 0]]
    }) }));
    const result = await recognizeWorkbookScan({ complete }, image, "table", signal);
    expect(complete).toHaveBeenCalledWith(expect.objectContaining({ images: [image], signal }));
    expect(result.headers).toEqual(["订单号", "金额", "说明"]);
    expect(result.rows[0]).toEqual([
      { text: "0007", uncertain: false }, { text: "12.5", uncertain: false }, { text: "=2+2", uncertain: false }
    ]);
    expect(result.rows[1]?.[0]).toEqual({ text: null, uncertain: true });
  });

  it.each([
    { headers: ["编号", "金额"], rows: [["0007"]], uncertain: [] },
    { headers: ["编号"], rows: [[100]], uncertain: [] },
    { headers: ["编号"], rows: [["0007"]], uncertain: [[3, 0]] },
    { headers: ["编号"], rows: [[null]], uncertain: [] }
  ])("rejects output that could shift or invent a worksheet cell", async body => {
    await expect(recognizeWorkbookScan({ complete: async () => ({ text: JSON.stringify(body) }) }, image, "table", signal))
      .rejects.toThrow("识别结果");
  });

  it("requires one column when extracting lines and propagates explicit cancellation", async () => {
    const complete = vi.fn(async () => ({ text: '{"headers":["原文"],"rows":[["第一行"]],"uncertain":[]}' }));
    expect((await recognizeWorkbookScan({ complete }, image, "text", signal)).headers).toEqual(["文字"]);
    const controller = new AbortController();
    controller.abort();
    await expect(recognizeWorkbookScan({ complete }, image, "text", controller.signal)).rejects.toMatchObject({ name: "AbortError" });
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
