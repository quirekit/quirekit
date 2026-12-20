import { expect, it } from "vitest";
import { createBlocks } from "./blocks";

it("fits dense integer runs with row gaps into the smaller index and locates both block edges", () => {
  const sheet = createBlocks("s", [undefined, "0.00"], 1024 * 1024);
  const count = 8000 * 20;
  for (let i = 0; i < count; i++) sheet.append(Math.floor(i / 20) * 3, i % 20 + 5, 1, 0, i - 72000);
  expect(sheet.cells).toBe(count);
  expect(sheet.indexedBytes).toBeLessThan(1024 * 1024);
  for (const i of [0, 1, 19, 20, 16383, 16384, 32767, 32768, 111111, count - 1]) {
    const row = Math.floor(i / 20) * 3, column = i % 20 + 5;
    const range = { sheetId: "s", startRow: row, endRow: row + 2, startColumn: column, endColumn: column };
    expect(sheet.read(range)).toEqual([{ row, column, result: { status: "value", value: i - 72000 }, numberFormat: "0.00" }]);
  }
  const range = { sheetId: "s", startRow: 2457, endRow: 2460, startColumn: 3, endColumn: 25 };
  expect(sheet.read(range).map(cell => cell.result)).toEqual(Array.from({ length: 40 }, (_, i) => ({ status: "value", value: i + 16380 - 72000 })));
  expect(sheet.summary(5)).toMatchObject({ count: 8000, sum: 63920000 });
});

it("preserves fractions, large coordinates, signed zero, format changes and gaps in numeric blocks", () => {
  const sheet = createBlocks("s", [undefined, "0.00"], 1024 * 1024);
  const values = [1.005, -0, 0.1, 2 ** 40, Number.MAX_SAFE_INTEGER, -2147483649, 1e-20, 1e40];
  for (let i = 0; i < 32768; i++) {
    sheet.append(1048064 + Math.floor(i / 64), 16320 + i % 64, i < 16384 ? 0 : i % 2, 0, values[i % values.length]!);
  }
  expect(sheet.indexedBytes).toBeLessThan(500000);
  const result = sheet.read({ sheetId: "s", startRow: 1048319, endRow: 1048320, startColumn: 16376, endColumn: 16383 });
  expect(result.map(cell => cell.result)).toEqual([...values, ...values].map(value => ({ status: "value", value })));
  expect(result.map(cell => cell.numberFormat)).toEqual(Array.from({ length: 16 }, (_, i) => i >= 8 && i % 2 ? "0.00" : undefined));
});

it("does not relax the memory limit for sparse coordinates, missing caches or errors", () => {
  const sheet = createBlocks("s", [undefined], 500000);
  sheet.append(0, 0, 0, 4, 0);
  sheet.append(1, 0, 0, 3, sheet.store("#REF!"));
  for (let row = 2; row < 16384; row++) sheet.append(row, 0, 0, 0, row);
  expect(() => sheet.append(16384, 0, 0, 0, 1)).toThrow(/内存/u);
  expect(sheet.summary(0)).toMatchObject({ missing: 1, errors: 1, sum: null });
});

it("packs adjacent numeric columns with distinct formats and retains offsets above 255", () => {
  const formats = ["General", "#,##0.00", "00000000"];
  formats[400] = "0.00%";
  const sheet = createBlocks("s", formats, 1024 * 1024);
  for (let i = 0; i < 120000; i++) {
    sheet.append(Math.floor(i / 20) * 2, i % 20, i === 16383 ? 400 : i % 3, 0, i);
  }
  for (const i of [0, 1, 16383, 16384, 32767, 32768, 99999, 119999]) {
    const row = Math.floor(i / 20) * 2, column = i % 20;
    const range = { sheetId: "s", startRow: row, endRow: row + 1, startColumn: column, endColumn: column };
    expect(sheet.read(range)).toEqual([{ row, column, result: { status: "value", value: i },
      numberFormat: formats[i === 16383 ? 400 : i % 3] }]);
  }
  // Seven integer blocks, one extra byte per format in the first block, 5,740 runs and one writable tail.
  expect(sheet.indexedBytes).toBe(7 * 16384 * 5 + 16384 + 5740 * 10 + 16384 * 19 + 20 * 192);
});

it("retains exact doubles, shared text and booleans alongside integers within the live index budget", () => {
  const sheet = createBlocks("s", ["General", "#,##0.00"], 1024 * 1024);
  const label = sheet.store("门店-003");
  const wide = [1.005, -0, 0.1, 2 ** 40, Number.MAX_SAFE_INTEGER, -2147483649, 1e-20, 1e40];
  const count = 96000;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 16), column = i % 16;
    const kind = column === 14 ? 1 : column === 15 ? 2 : 0;
    const value = column === 14 ? label : column === 15 ? row % 2 : column === 13 ? wide[row % 8]! : i - 50000;
    sheet.append(row, column, column === 13 ? 1 : 0, kind, value);
  }
  expect(sheet.indexedBytes).toBeLessThan(850000);
  for (const row of [0, 1, 2, 3, 4, 5, 6, 7, 1023, 1024, 2047, 2048, 5999]) {
    const cells = sheet.read({ sheetId: "s", startRow: row, endRow: row, startColumn: 12, endColumn: 15 });
    expect(cells.map(cell => cell.result)).toEqual([row * 16 + 12 - 50000, wide[row % 8], "门店-003", Boolean(row % 2)]
      .map(value => ({ status: "value", value })));
    expect(cells[1]!.numberFormat).toBe("#,##0.00");
  }
  expect(sheet.summary(13).count).toBe(6000);
  expect(sheet.summary(14).other).toBe(6000);
  expect(sheet.summary(15).other).toBe(6000);
});

it("uses the original doubles if only the tags and runs fit, and declines packing below that threshold", () => {
  const active = 19 * 16384, columns = 16 * 192, runs = 1024 * 10, tags = 16384 / 4;
  for (const margin of [-1, 0]) {
    const sheet = createBlocks("s", [undefined], active + columns + runs + tags + margin);
    for (let i = 0; i < 16384; i++) sheet.append(Math.floor(i / 16), i % 16, 0, i % 16 === 1 ? 2 : 0, i % 16 === 1 ? 1 : i + 0.125);
    expect(sheet.indexedBytes).toBe(columns + (margin < 0 ? active : runs + tags + 8 * 16384));
    expect(sheet.read({ sheetId: "s", startRow: 1023, endRow: 1023, startColumn: 0, endColumn: 1 }).map(cell => cell.result))
      .toEqual([{ status: "value", value: 16368.125 }, { status: "value", value: true }]);
  }
});
