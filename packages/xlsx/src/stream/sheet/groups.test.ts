import { expect, it } from "vitest";
import { createBlocks } from "./blocks";
import { sparseBytes } from "./positions";

it("uses every occupied row, including rows spanning two packed blocks, in either column order", () => {
  const sheet = createBlocks("s", [undefined], 1024 * 1024);
  const names = [sheet.store("北"), sheet.store("南")];
  const total = [0, 0];
  for (let i = 0; i < 12000; i++) {
    const row = 5 + 10 * i;
    sheet.append(row, 2, 0, 0, i + 0.25);
    sheet.append(row, 3, 0, 1, names[i % 2]!);
    sheet.append(row, 4, 0, 0, i + 0.25);
    sheet.append(row, 5, 0, 0, i);
    sheet.append(row, 6, 0, 0, i);
    total[i % 2]! += i + 0.25;
  }
  const bytes = sheet.indexedBytes;
  expect(bytes).toBeLessThan(1024 * 1024);
  for (const column of [2, 4]) {
    const result = sheet.groupSummary({ column, by: 3 });
    expect(result).toMatchObject({ rows: 12000, ...sheet.summary(column) });
    expect(result.groups).toEqual(["北", "南"].map((key, i) => ({ key, firstRow: 5 + 10 * i, rows: 6000,
      count: 6000, sum: total[i], other: 0, missing: 0, errors: 0 })));
  }
  expect(sheet.indexedBytes).toBe(bytes);
});

it("distinguishes raw key types, empty text and absent cells and never guesses a missing amount", () => {
  const sheet = createBlocks("s", [undefined], 1024 * 1024);
  sheet.append(2, 0, 0, 1, sheet.store("header"));
  sheet.append(2, 1, 0, 0, 300);
  sheet.append(4, 0, 0, 2, 1);
  sheet.append(4, 1, 0, 1, sheet.store("1"));
  sheet.append(6, 0, 0, 0, 1);
  sheet.append(6, 1, 0, 3, sheet.store("#VALUE!"));
  sheet.append(7, 0, 0, 1, sheet.store("1"));
  sheet.append(7, 1, 0, 4, 0);
  sheet.append(9, 0, 0, 1, sheet.store(""));
  sheet.append(11, 1, 0, 0, 1e18);
  sheet.append(12, 1, 0, 0, 0.5);
  sheet.append(13, 1, 0, 0, -1e18);
  sheet.append(14, 5, 0, 0, 200);
  expect(sheet.groupSummary({ column: 1, by: 0, skipFirstRow: true })).toMatchObject({
    rows: 8, count: 3, sum: null, other: 1, missing: 1, errors: 1, groups: [
      { key: true, other: 1 }, { key: 1, sum: null, errors: 1 }, { key: "1", sum: null, missing: 1 },
      { key: "", count: 0, rows: 1 }, { key: null, firstRow: 11, count: 3, rows: 4, sum: 0.5 }
    ]
  });
  expect(() => sheet.groupSummary({ column: 0, by: 1 })).toThrow(/错误/u);
  expect(() => sheet.groupSummary({ column: 9, by: 1 })).toThrow(/范围/u);
});

it("rejects excessive group counts, long keys and budget overruns without charging the retained index", () => {
  const sheet = createBlocks("s", [undefined], 1024 * 1024);
  for (let i = 0; i <= 256; i++) sheet.append(i, 0, 0, 0, i);
  sheet.append(256, 1, 0, 1, sheet.store("x".repeat(257)));
  const before = sheet.indexedBytes;
  expect(() => sheet.groupSummary({ column: 1, by: 0 })).toThrow(/256 组/u);
  expect(() => sheet.groupSummary({ column: 0, by: 1 })).toThrow(/过长/u);
  expect(sheet.groupSummary({ column: 0, by: 0, skipFirstRow: true }).groups).toHaveLength(256);
  expect(sheet.indexedBytes).toBe(before);
  const tight = createBlocks("s", [undefined], sparseBytes + 200);
  tight.append(0, 0, 0, 0, 4);
  expect(() => tight.groupSummary({ column: 0, by: 0 })).toThrow(/内存/u);
  expect(tight.summary(0).sum).toBe(4);
});
