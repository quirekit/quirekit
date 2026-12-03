import { strToU8 } from "fflate";
import { expect, it, vi } from "vitest";
import { child, children, parsePart, spreadNs } from "../opc/xml";
import { appendOrdered, indexRows } from "./positions";

it("inserts only the missing row and keeps ordered source rows and the extension in place", () => {
  const document = parsePart(strToU8(`<sheetData xmlns="${spreadNs}">
    <row r="1" ht="24" customHeight="1"/>
    <row r="3" hidden="1"/>
    <extLst/>
  </sheetData>`), "sheet1.xml");
  const data = document.documentElement!;
  const rows = indexRows(data);
  const original = [...rows.values()];
  const extension = child(data, "extLst");
  const inserted = document.createElementNS(spreadNs, "row");
  inserted.setAttribute("r", "2");
  rows.set(1, inserted);
  const insert = vi.spyOn(data, "insertBefore");

  appendOrdered(data, rows);

  expect(insert).toHaveBeenCalledTimes(1);
  expect(children(data)).toEqual([original[0], inserted, original[1], extension]);
  expect(original[0]?.getAttribute("ht")).toBe("24");
  expect(original[1]?.getAttribute("hidden")).toBe("1");
  insert.mockRestore();
});

it("appends new rows in order when creating or extending a sheet", () => {
  const document = parsePart(strToU8(`<sheetData xmlns="${spreadNs}"><row r="1"/></sheetData>`), "sheet1.xml");
  const data = document.documentElement!;
  const rows = indexRows(data);
  for (const row of [2, 1]) {
    const element = document.createElementNS(spreadNs, "row");
    element.setAttribute("r", String(row + 1));
    rows.set(row, element);
  }
  const insert = vi.spyOn(data, "insertBefore");

  appendOrdered(data, rows);

  expect(insert.mock.calls.map(([node, reference]) => [node, reference])).toEqual([[rows.get(1), null], [rows.get(2), null]]);
  expect(children(data).map(row => row.getAttribute("r"))).toEqual(["1", "2", "3"]);
  insert.mockRestore();
});
