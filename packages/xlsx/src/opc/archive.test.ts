import { strToU8, unzipSync, zipSync } from "fflate";
import { expect, it } from "vitest";
import { createXlsx, maximumXlsxInputBytes, openXlsx } from "../index";
import { openArchive } from "./archive";

const mib = 1024 * 1024;

it("opens a sparse XLSX larger than 32 MiB and preserves unrelated parts on edit", () => {
  const parts = unzipSync(createXlsx({ version: 1, revision: 0, id: "ledger", name: "Ledger",
    sheets: [{ id: "orders", name: "Orders", cells: [] }] }));
  const attachment = "customXml/ledger.bin";
  parts[attachment] = new Uint8Array(32 * mib);
  parts[attachment]!.fill(19, 32 * mib - 8);
  const bytes = zipSync(parts, { level: 0 });
  expect(bytes.length).toBeGreaterThan(32 * mib);
  const file = openXlsx("Ledger", bytes, { shareCellInputs: true });
  const sheet = file.snapshot.sheets[0]!;
  const saved = file.write({ ...file.snapshot, sheets: [{ ...sheet, cells: [
    { row: 1_048_575, column: 16_383, input: { kind: "value", value: 42 } }
  ] }] });
  const reopened = openXlsx("Ledger", saved);
  expect(reopened.snapshot.sheets[0]?.cells[0]).toMatchObject({ row: 1_048_575, column: 16_383, input: { value: 42 } });
  expect(Buffer.from(unzipSync(saved)[attachment]!).equals(parts[attachment]!)).toBe(true);
});

it("keeps an outer bound before parsing the compressed file", () => {
  expect(maximumXlsxInputBytes).toBe(128 * mib);
  expect(() => openArchive(new Uint8Array(maximumXlsxInputBytes + 1))).toThrow(/文件超过 128 MiB/u);
});

it("rejects excessive expanded bytes across parts and excessive entry counts", () => {
  const part = new Uint8Array(mib);
  const files = Object.fromEntries(Array.from({ length: 129 }, (_, index) => ["part" + index, part]));
  const compressed = zipSync(files, { level: 1 });
  expect(compressed.length).toBeLessThan(mib);
  expect(() => openArchive(compressed)).toThrow(/解压后超过 128 MiB/u);
  const empty = strToU8("");
  const entries = Object.fromEntries(Array.from({ length: 4097 }, (_, index) => ["part" + index, empty]));
  expect(() => openArchive(zipSync(entries, { level: 0 }))).toThrow(/4096/u);
});
