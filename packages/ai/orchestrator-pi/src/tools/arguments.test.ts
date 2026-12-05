import { expect, it } from "vitest";
import { readWrittenArguments } from "./arguments";

const schema = { type: "object", properties: { operations: { type: "array" }, text: { type: "string" } } };

it("reads a list written as JSON text, closing brackets the model left open", () => {
  const read = (operations: string) => (readWrittenArguments(schema, { operations, text: "[1]" }) as { operations: unknown }).operations;
  expect(read("\n[{\"op\": \"a\"}]\n")).toEqual([{ op: "a" }]);
  expect(read("[{\"op\":\"a\",\"params\":{\"fill\":{\"t\":\"x}]\"}}]")).toEqual([{ op: "a", params: { fill: { t: "x}]" } } }]);
  expect(read("[{\"op\":\"a\",\"params\":{\"fill\":{\"t\":\"x\"}}, {\"op\":\"b\"}]")).toEqual([{ op: "a", params: { fill: { t: "x" } } }, { op: "b" }]);
  expect(read("not json")).toBe("not json");
  expect(readWrittenArguments(schema, { text: "[1]" })).toEqual({ text: "[1]" });
});
