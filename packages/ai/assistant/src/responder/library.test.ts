import { expect, it } from "vitest";
import type { AiChatAttachment } from "@quirekit/ai-chat";
import { referenceLibrary } from "./library";

const file: AiChatAttachment = { id: "a", name: "合同.docx", mediaType: "application/octet-stream", size: 22,
  kind: "document", data: "", parts: [{ name: "首页", text: "第一行\n第二行" }, { name: "付款", text: "进度款 20%\n付款条件为验收" }] };

it("finds a late clause, batches excerpts and counts only fully read sections", async () => {
  const lib = referenceLibrary([file]);
  const hits = JSON.parse(await lib.search({ query: "付款 验收" }, new AbortController().signal));
  expect(hits.hits[0]).toMatchObject({ file: 1, part: 2, line: 2 });
  expect(JSON.parse(lib.list())[0].read).toBe(0);
  const batch = JSON.parse(lib.read({ file: 1, parts: [2, 1], limit: 1 }));
  expect(batch.results.map((item: { part: number }) => item.part)).toEqual([2, 1]);
  expect(JSON.parse(lib.list())[0].read).toBe(0);
  lib.read({ file: 1, parts: [1, 2], from: 2 });
  expect(JSON.parse(lib.list())[0].read).toBe(2);
  expect(() => lib.read({ file: 1, parts: [1, 1] })).toThrow();
  expect(() => lib.read({ file: 1, parts: [1, 3] })).toThrow();
});

it("aggregates confirmed numeric cells locally without evaluating formulas or counting labels", () => {
  const sheet = { ...file, name: "results.xlsx", parts: [{ name: "结果", text: "A1=名称\tB1=数值\nA2=甲\tB2=12.5\nA3=乙\tB3=-2\nB4==1+2\tC4=900" }] };
  const lib = referenceLibrary([file, sheet]);
  expect(JSON.parse(lib.analyze!({ file: 2, range: "B1:B4" }))).toMatchObject({ count: 2, sum: 10.5, mean: 5.25, min: -2, max: 12.5 });
  expect(() => lib.analyze!({ file: 1, range: "A1:A2" })).toThrow();
  expect(JSON.parse(lib.list())[1].read).toBe(0);
});

it("accepts bounded local semantic hits, falls back on unavailable ranking and observes cancellation", async () => {
  const lib = referenceLibrary([file], false, async () => [1, 1, -2, 900]);
  const signal = new AbortController().signal;
  expect(JSON.parse(await lib.search({ query: "结算" }, signal)).hits).toEqual([{ file: 1, part: 2, line: 1, text: "进度款 20%" }]);
  const lexical = referenceLibrary([file], false, async () => { throw new Error("offline"); });
  expect(JSON.parse(await lexical.search({ query: "第一行" }, signal)).total).toBe(1);
  await expect(lib.search({ query: "结算" }, AbortSignal.abort())).rejects.toThrow();
  expect(() => lib.read({ file: 1, parts: [1, 4] })).toThrow();
  expect(JSON.parse(lib.list())[0].read).toBe(0);
});

it("respects quoted commas, line breaks and escaped quotes for CSV row addresses", () => {
  const data = '客户,金额\r\n"张,三",12\n"李\n四","3.5"\n"甲""乙",=1+1\n丙,123';
  const lib = referenceLibrary([{ ...file, kind: "text", name: "data.csv", parts: undefined, data }]);
  expect(JSON.parse(lib.analyze!({ file: 1, range: "B2:B4" }))).toMatchObject({ count: 2, sum: 15.5, excluded: 1 });
});
