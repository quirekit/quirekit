import { validated, createItem } from "../../plugin";
import type { PageState } from "../../plugin";
import { expect, it } from "vitest";
import { createWhiteboardDocument, whiteboardPages } from "@quirekit/whiteboard";
import { changes, check, merge, winners } from "./changes";
import type { Versioned } from "./types";

const initial: PageState = {
  pages: whiteboardPages(createWhiteboardDocument("room").scene).map((page) => ({ ...page, scene: validated(page.scene) })),
  active: 0
};
const first = initial.pages[0]!;
const shape = createItem("diamond", { x: 10, y: 24 });
const entry: Versioned = { page: first.id, id: shape.id, actor: "a", clock: 1, kind: "item", value: shape };

it("resolves simultaneous writes independently of delivery order and retains tombstones", () => {
  const other = { ...entry, actor: "b", value: { ...shape, x: 100 } };
  const left = winners(new Map(), [entry, other]);
  const right = winners(new Map(), [other, entry]);
  expect(left.delta).toEqual(right.delta);
  const shared = merge(initial, left.delta, left.next);
  expect(shared.pages[0]!.scene.elements[0]!.x).toBe(100);
  const deleted = winners(left.next, [{ ...entry, clock: 2, value: null }]);
  expect(merge(shared, deleted.delta, deleted.next)).toEqual(initial);
  expect(winners(deleted.next, [entry, other, other]).delta).toEqual([]);
});

it("merges disjoint objects, reorders pages by id and never transmits the active page", () => {
  const second = { ...first, id: "second", title: "Page 2" };
  const pages = { pages: [second, first], active: 1 };
  const added = changes(initial, pages).map((change) => ({ ...change, actor: "a", clock: 1 }));
  const extra = createItem("ellipse", { x: 60, y: 40 });
  const batch = winners(new Map(), [...added, entry, { ...entry, id: extra.id, value: extra, actor: "b" }]);
  const next = merge(initial, batch.delta, batch.next);
  check(next);
  expect(next.active).toEqual(1);
  expect(next.pages[1]!.scene.elements).toHaveLength(2);
  expect(changes(next, { ...next, active: 0 })).toEqual([]);
  expect(winners(batch.next, batch.delta).delta).toEqual([]);
});

it("rejects malformed identities, order and page shells before mutating the book", () => {
  expect(() => winners(new Map(), [{ ...entry, id: "", kind: "stack", value: ["a", "a"] }])).toThrow();
  expect(() => merge(initial, [{ ...entry, id: "different" }], new Map())).toThrow();
  expect(() => merge(initial, [{ ...entry, id: "", kind: "page", value: { scene: {}, title: 4 } }], new Map())).toThrow();
  expect(initial.pages[0]!.scene.elements).toHaveLength(0);
});

it("merges votes and discussions independently from page renames, and rejects malformed ballots", () => {
  const debate = { kind:"comment" as const, text:"keep this", author:"Guest", target:"", reply:"", time:10 };
  const one = {...first, scene:{...first.scene, quirekitWorkshop:{"comment:a":debate} }};
  const two = {...first, title:"Renamed", scene:{...first.scene, quirekitWorkshop:{"vote:guest":{kind:"vote" as const, target:shape.id, round:"r1"}}}};
  const incoming = changes(initial, {pages:[two],active:0}).map(change => ({...change,clock:1,actor:"B"}));
  expect(incoming.map(change=>change.kind)).toEqual(["page","workshop"]);
  const update = winners(new Map(),incoming);
  const combined = merge({pages:[one],active:0},update.delta,update.next);
  expect(combined.pages[0]).toMatchObject({title:"Renamed",scene:{quirekitWorkshop:{
    ...one.scene.quirekitWorkshop,...two.scene.quirekitWorkshop
  }}});
  expect(()=>winners(new Map(),[{...entry,kind:"workshop",id:"comment:a",value:{...debate,time:Number.MAX_SAFE_INTEGER}}])).toThrow();
  expect(()=>winners(new Map(),[{...entry,kind:"workshop",id:"vote:guest",value:{kind:"vote",target:23}}])).toThrow();
});
