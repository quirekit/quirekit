import { expect, it, vi } from "vitest";
import { createFlowSearch, emptyFlowSearch, flowSearchHint } from "./search";

it("refreshes once per query or semantic batch and revalidates stale hits", () => {
  const hit = { id: "one", title: "Article", shape: "rectangle" as const, preview: "body" };
  let publish = () => {}, current = emptyFlowSearch;
  const dispose = vi.fn(), locateNode = vi.fn();
  const searchNodes = vi.fn((query: string) => query ? { total: 3, items: [hit] } : { total: 0, items: [] });
  const session = createFlowSearch({ searchNodes, locateNode, subscribeSearch(listener) { publish = listener; return dispose; } },
    state => { current = state; });
  expect(flowSearchHint(current, "en")).not.toContain("0");
  session.query("art"); session.query("art");
  expect(flowSearchHint(current, "en")).toContain("3");
  expect(flowSearchHint(current, "zh-CN")).toContain("前 1 个");
  expect(searchNodes).toHaveBeenCalledTimes(1);
  publish();
  expect(searchNodes).toHaveBeenCalledTimes(2);
  locateNode.mockImplementationOnce(() => { throw new Error("Node gone"); });
  searchNodes.mockReturnValueOnce({ total: 0, items: [] });
  session.locate("one");
  expect(current.error).toBe("Node gone");
  expect(current.items).toEqual([]);
  searchNodes.mockImplementationOnce(() => { throw new Error("Query rejected"); });
  session.query("next");
  expect(current.error).toBe("Query rejected");
  publish();
  expect(current.items).toEqual([hit]);
  expect(current.error).toBe("");
  session.dispose();
  expect(dispose).toHaveBeenCalledOnce();
});
