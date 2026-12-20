import { expect, it } from "vitest";
import { formatWorkbookLocalBindings } from "./references";

it("converts only bound parameters and unqualified binding calls in the calculation projection", () => {
  const stored = `=SUM(_xlfn.LAMBDA(_xlpm.x,_xlpm.X+'_xlpm.x'!B2+T[_xlpm.x]+N("_xlfn.LAMBDA(_xlpm.x)"))(2),_xlpm.x,Data!_xlfn.LAMBDA(3))`;
  const projected = `=SUM(LAMBDA(x,X+'_xlpm.x'!B2+T[_xlpm.x]+N("_xlfn.LAMBDA(_xlpm.x)"))(2),_xlpm.x,Data!_xlfn.LAMBDA(3))`;
  expect(formatWorkbookLocalBindings(stored, "expression")).toBe(projected);
  expect(formatWorkbookLocalBindings(projected, "expression")).toBe(projected);
});

it("respects shadowing, callable variables, multiple parameters and sibling scopes", () => {
  const source = "=LET(fn,LAMBDA(x,y,LET(x,x+1,x*y)),fn(2,3))+x+y+fn";
  const stored = "=LET(_xlpm.fn,LAMBDA(_xlpm.x,_xlpm.y,LET(_xlpm.x,_xlpm.x+1,_xlpm.x*_xlpm.y)),_xlpm.fn(2,3))+x+y+fn";
  expect(formatWorkbookLocalBindings(source, "native")).toBe(stored);
  expect(formatWorkbookLocalBindings(stored, "expression")).toBe(source);
});
