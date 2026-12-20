import { expect, it } from "vitest";
import { createWorkbookStore } from "../store";
import { hydrateWorkbookStore } from "./hydrate";
import type { WorkbookSnapshot } from "../types";

/** @returns Numbers with a non-zero first column and two separated source rows. */
function sample() {
  const cells = [2, 5].flatMap(row => Array.from({ length: 20 }, (_, i) =>
    ({ row, column: i + 3, input: { kind: "value" as const, value: row * 100 + i / 8 } })));
  return { version: 1, id: "book", revision: 0, name: "Book", sheets: [{ id: "s", name: "Data", cells }] } satisfies WorkbookSnapshot;
}

it("packs contiguous numbers and detaches source inputs without changing range order", () => {
  const source = sample();
  const rows = hydrateWorkbookStore(source).sheets.get("s")!.rows;
  expect(rows.get(2)).not.toBeInstanceOf(Map);
  const store = createWorkbookStore(source);
  source.sheets[0]!.cells[0]!.input.value = 999;
  const address = { sheetId: "s", row: 2, column: 3 };
  expect(store.get(address)).toEqual({ kind: "value", value: 200 });
  expect(Object.isFrozen(store.get(address))).toBe(true);
  expect(store.get({ ...address, column: 2 })).toBeNull();
  expect([...store.inputsInRange({ sheetId: "s", startRow: 2, endRow: 5, startColumn: 21, endColumn: 26 })])
    .toEqual(sample().sheets[0]!.cells.filter(cell => cell.column >= 21));
  expect(store.snapshot(0).sheets[0]!.cells).toEqual(sample().sheets[0]!.cells);
});

it("promotes only the edited row for sparse changes and supports exact reversal", () => {
  const store = createWorkbookStore(sample());
  const address = { sheetId: "s", row: 2, column: 3 };
  const before = store.get(address);
  store.apply([{ address, before, after: null }]);
  expect(store.get(address)).toBeNull();
  store.apply([{ address, before: null, after: before }]);
  expect(store.snapshot(2).sheets[0]!.cells).toEqual(sample().sheets[0]!.cells);
  const source = sample(), cells = source.sheets[0]!.cells;
  cells.push({ row: 2, column: 2, input: { kind: "value", value: 2 } });
  expect(createWorkbookStore(source).get({ ...address, column: 2 })).toEqual({ kind: "value", value: 2 });
  cells.push(cells[0]!);
  expect(() => createWorkbookStore(source)).toThrow(/Duplicate cell/);
});

it("keeps numeric validation even on compact rows", () => {
  const source = sample();
  source.sheets[0]!.cells[5]!.input.value = Infinity;
  expect(() => createWorkbookStore(source)).toThrow(/finite/);
});
