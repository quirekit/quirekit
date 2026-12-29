import { expect, it, vi } from "vitest";
import { createMindMapSearchView } from "./view";
import type { SimpleInstance, SimpleTree } from "../../vendor/types";

vi.mock("../../vendor/selection", () => ({ setMindMapSelection: vi.fn() }));

/** @param uid - Topic. @param expand - Whether open. @param children - Subtrees. @returns Render carrier. */
const tree = (uid: string, expand: boolean, children: SimpleTree[] = []) => ({ data: { uid, text: uid, expand, richText: false }, children }) as SimpleTree;

/** @returns A renderer double that redraws the open topics on every layout. */
function fake() {
  const renderTree = tree("root", true, [tree("a", false, [tree("a1", true)])]);
  const listeners = new Map<string, () => void>();
  const drawn = () => {
    const nodes: Record<string, unknown> = {};
    const walk = (item: SimpleTree): void => {
      nodes[item.data.uid] = { getData: () => item.data.uid, group: { node: { style: { filter: "" } } }, left: 0, top: 0, width: 10, height: 10 };
      if (item.data.expand) item.children.forEach(walk);
    };
    walk(renderTree); return nodes;
  };
  const instance = {
    command: { getCopyData: () => structuredClone(renderTree) },
    renderer: {
      renderTree, nodeCache: drawn(), activeNodeList: [],
      findNodeByUid: (id: string) => (instance.renderer.nodeCache as Record<string, unknown>)[id]
    },
    view: { scale: 1, x: 0, y: 0, translateXY() {} }, width: 800, height: 600,
    render(done: () => void) { instance.renderer.nodeCache = drawn(); listeners.get("node_tree_render_end")?.(); done(); },
    on(event: string, callback: () => void) { listeners.set(event, callback); }, off() {},
    emit() {}
  };
  return { instance: instance as unknown as SimpleInstance, renderTree };
}

it("opens folded branches in the view only, so copies for history and documents stay folded", async () => {
  const { instance, renderTree } = fake();
  const view = createMindMapSearchView(instance);
  expect(await view.show(["a1"], "a1")).toBe(true);
  expect(renderTree.children[0]!.data.expand).toBe(true);
  expect(instance.command.getCopyData()!.children[0]!.data.expand).toBe(false);
  await view.clear();
  expect(renderTree.children[0]!.data.expand).toBe(false);
});

it("hides search state while artwork is captured and restores it afterwards", async () => {
  const { instance, renderTree } = fake();
  const view = createMindMapSearchView(instance);
  await view.show(["a1"], "a1");
  const seen = await view.without(() => renderTree.children[0]!.data.expand);
  expect(seen).toBe(false);
  expect(renderTree.children[0]!.data.expand).toBe(true);
});

it("highlights the current match strongly and the other matches faintly", async () => {
  const { instance } = fake();
  const view = createMindMapSearchView(instance);
  await view.show(["root", "a1"], "a1");
  const filter = (id: string) => (instance.renderer.nodeCache[id] as unknown as { group: { node: { style: { filter: string } } } }).group.node.style.filter;
  expect(filter("a1")).toContain("5px");
  expect(filter("root")).toContain("45%");
  expect(filter("a")).toBe("");
});
