import { Schema } from "@quirekit/pm";
import { expect, it, vi } from "vitest";
import { createSelectionReferenceSource } from "./reference";
import { readStructuredSelectionExcerpt } from "./structured";
import { readSelectionPage } from "./read";

it("reads one bounded preview per changed selection and performs no text work at a caret or after unsubscribe", () => {
  let range = { from: 12, to: 12 };
  let notify: (() => void) | undefined;
  const slice = vi.fn((from: number, to: number) => "a".repeat(to - from));
  const observer = vi.fn();
  const source = createSelectionReferenceSource(() => range, () => 1, slice, listener => {
    notify = listener;
    return () => { notify = undefined; };
  });
  const detach = source.subscribe(observer);
  notify?.();
  expect(slice).not.toHaveBeenCalled();
  for (const to of [18, 35, 15_000]) { range = { from: 12, to }; notify?.(); source.read(); }
  expect(slice.mock.calls).toEqual([[12, 18], [12, 35], [12, 172]]);
  expect(observer).toHaveBeenCalledTimes(3);
  notify?.();
  expect(slice).toHaveBeenCalledTimes(3);
  range = { from: 26, to: 26 };
  notify?.();
  expect(source.read()).toBeNull();
  detach();
  range = { from: 1, to: 200 };
  notify?.();
  expect(slice).toHaveBeenCalledTimes(3);
});

it("starts a multi-paragraph preview at the resolved position near the end of a large document", () => {
  const schema = new Schema({ nodes: { doc: { content: "paragraph+" }, paragraph: { content: "text*" }, text: {} } });
  const paragraphs = Array.from({ length: 1_000 }, () => schema.node("paragraph", null, schema.text("abcdefgh")));
  const doc = schema.node("doc", null, paragraphs);
  const start = doc.resolve(9_986);
  const child = vi.spyOn(doc, "child");
  expect(readStructuredSelectionExcerpt(start, 9_996)).toBe("fgh abcde");
  expect(child.mock.calls).toEqual([[999]]);
});

it("continues long selection reads without splitting an emoji and reports stale or empty targets", () => {
  const content = "字".repeat(11_999) + "🙂尾";
  const slice = (from: number, to: number) => content.slice(from, to);
  const range = { from: 0, to: content.length };
  const first = readSelectionPage(range, 0, slice);
  expect(first.value).toEqual({ text: "字".repeat(11_999), nextOffset: 11_999 });
  expect(readSelectionPage(range, 11_999, slice).value.text).toBe("🙂尾");
  expect(readSelectionPage(null, 0, slice).summary).toContain("changed");
  expect(readSelectionPage({ from: 0, to: 0 }, 0, slice).summary).toContain("Nothing was selected");
});
