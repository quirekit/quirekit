import { DocAttrStep, Schema } from "@quirekit/pm";
import { expect, it } from "vitest";
import { changedWordResources } from "./changed";
import { createWordResourceTable } from "./table";

const schema = new Schema({ nodes: { doc: { content: "text*", attrs: { registry: { default: null } } }, text: {} } });
const read = (value: unknown): object => (value ?? {}) as object;
const table = createWordResourceTable([
  { name: "list", kept: { attribute: "registry", field: "lists", read }, usedBy: [], holds: [{ at: ["style"], resource: "style" }] },
  { name: "style", kept: { attribute: "registry", field: "styles", read }, usedBy: [] }
]);
const before = { version: 1, lists: { a: { id: "a", size: 1 }, b: { id: "b" } }, styles: { s: { id: "s" } } };

/** @param value - Registry after a step. @returns The records the step is said to change. */
const changed = (value: object): string[] => changedWordResources(new DocAttrStep("registry", value), schema.node("doc", { registry: before }), table)
  .map(({ resource, id }) => `${resource.name}:${id}`);

it("names the records a step changes, next to ones it adds", () => {
  expect(changed({ ...before, lists: { ...before.lists, a: { id: "a", size: 2 }, c: { id: "c" } } })).toEqual(["list:a"]);
  expect(changed(before)).toEqual([]);
});

it("names none when the step does more, or changes what another record holds", () => {
  const lists = { ...before.lists, a: { id: "a", size: 2 } };
  expect(changed({ ...before, version: 2, lists })).toEqual([]);
  expect(changed({ ...before, lists: { a: lists.a } })).toEqual([]);
  expect(changed({ ...before, lists, styles: { s: { id: "s", bold: true } } })).toEqual([]);
});
