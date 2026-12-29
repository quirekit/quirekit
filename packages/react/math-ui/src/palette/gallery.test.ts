import { expect, it } from "vitest";
import { formulaGallery, formulaInsertion, formulaMatrix } from "@quirekit/math-ui/controls";

it("keeps matrix setup separate from search and fixes the width of cases", () => {
  const selected = formulaInsertion("matrix-bmatrix");
  expect(selected).toEqual({kind:"matrix", environment:"bmatrix"});
  const setup = formulaGallery("matrix", "   ", "bmatrix", 0);
  expect(setup.configuring).toBe(true);
  expect(setup.items).toHaveLength(0);
  expect(setup.highlight).toBe(-1);
  const search = formulaGallery("matrix", "π", "bmatrix", 0);
  expect(search.configuring).toBe(false);
  expect(search.highlight).toBe(0);
  expect(search.items.some(item => item.value === "symbol:π")).toBe(true);
  expect(formulaInsertion("symbol:π")).toEqual({kind:"symbol", text:"π"});
  expect(formulaInsertion("matrix-unknown")).toBeUndefined();
  expect(formulaMatrix("cases", "3", "7")).toEqual(formulaMatrix("cases", "3", "2"));
});
