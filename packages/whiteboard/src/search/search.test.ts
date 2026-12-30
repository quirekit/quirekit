import { expect, test } from "vitest";
import type { WhiteboardBookEntry } from "../library/types";
import type { WhiteboardScene } from "../types";
import { prepareSearchPage, acceptInkReading } from "./page";
import { correctSearchHit, findBookMatches } from "./query";
import type { BookSearchIndex, SearchPage } from "./types";

const ink = (id: string, version = 1) => ({ id, version, versionNonce: 5, type: "freedraw" });
const info = { id: "p", title: "计划", stamp: "v1" };
const scene = (...elements: WhiteboardScene["elements"]): WhiteboardScene => ({
  type: "excalidraw",
  version: 2,
  source: "quirekit",
  elements,
  appState: {},
  files: {}
});
const entry = { id: "a", title: "周会", pages: [info] } as unknown as WhiteboardBookEntry;
const book = (page: SearchPage): BookSearchIndex => ({ id: "a", mode: "paused", token: "v", pages: [page] });
const prepare = (s: WhiteboardScene, p?: SearchPage) => prepareSearchPage(info, s, p, [], "");
test("the page scope excludes pictures, deleted objects and linked ink, even on request retry", () => {
  const refs = [{ id: "a", version: 1, nonce: 5 }];
  const s = scene(
    ink("a"),
    ink("b"),
    { ...ink("c"), isDeleted: true },
    { id: "d", type: "image" },
    { id: "e", type: "text", text: "已核对", customData: { quirekitSource: { version: 1, items: refs } } }
  );
  const plan = prepare(s);
  expect(plan.pending.map((r) => r.id)).toEqual(["b"]);
  expect(plan.page.rows[0]?.items).toEqual(refs);
  expect(() => acceptInkReading(plan, [{ text: "bad", sources: [2] }])).toThrow();
  const page = acceptInkReading(plan, [{ text: "周五 14:30 回访", sources: [1] }]);
  expect(prepare(s, page).pending).toEqual([]);
  const found = findBookMatches(entry, book(page), "五14:30")[0]!;
  expect(found.items).toEqual([{ id: "b", version: 1, nonce: 5 }]);
  expect(findBookMatches({ ...entry, id: "b" }, book(page), "周五")).toEqual([]);
  expect(findBookMatches({ ...entry, draft: true }, book(page), "周五")).toEqual([]);
  expect(findBookMatches({ ...entry, pages: [{ ...info, stamp: "v2" }] }, book(page), "周五")).toEqual([]);
});
test("revision-safe corrections take precedence and changes enqueue only unaccounted ink", () => {
  const s = scene(ink("a"), ink("b"), { id: "d", type: "text", text: "Team A" });
  expect(() => acceptInkReading(prepare(s), [{ text: "周一", sources: [1] }])).toThrow();
  expect(() =>
    acceptInkReading(prepare(s), [
      { text: "周一", sources: [1] },
      { text: "周二", sources: [1, 2] }
    ])
  ).toThrow();
  const first = acceptInkReading(prepare(s), [
    { text: "周一", sources: [1] },
    { text: "周二", sources: [2] }
  ]);
  const index = book(first);
  const hit = findBookMatches(entry, index, "周一")[0]!;
  const fixed = correctSearchHit(index, hit, "周三");
  expect(findBookMatches(entry, fixed, "周一")).toHaveLength(0);
  expect(findBookMatches(entry, fixed, "周三")).toHaveLength(1);
  expect(findBookMatches(entry, fixed, "teama")).toHaveLength(1);
  expect(() => correctSearchHit(fixed, hit, "迟到")).toThrow();
  const p = fixed.pages[0]!;
  const changed = prepare(scene(ink("a"), ink("b", 2), ink("new")), p);
  expect(changed.pending.map((r) => r.id)).toEqual(["b", "new"]);
  expect(changed.page.rows.map((r) => r.text)).toEqual(["周三"]);
  expect(prepare(scene(), p).page.rows).toHaveLength(0);
  const note = { text: "手改", items: hit.items };
  const manual = prepareSearchPage(info, s, first, [note], "n");
  expect(manual.page.rows.map((r) => r.text)).not.toContain("周一");
  expect(manual.page.rows.map((r) => r.text)).toContain("手改");
  expect(manual.pending).toEqual([]);
});
