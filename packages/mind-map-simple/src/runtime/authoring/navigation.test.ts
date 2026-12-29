import { expect, it, vi } from "vitest";
import { createMindMapNavigation } from "./navigation";

it("restores visible topics atomically with one notification and no input or history when rejected", () => {
  const a = {nodeData:{data:{}},updateNodeByActive:vi.fn()};
  const b = {nodeData:{data:{}},updateNodeByActive:vi.fn()};
  const hide = vi.fn(), emit = vi.fn(), focus = vi.fn(), busy = vi.fn(() => false);
  const find = vi.fn((id:string) => id === "a" ? a : id === "b" ? b : undefined);
  const instance = {renderer:{activeNodeList:[],emitNodeActiveEventTimer:null,findNodeByUid:find,textEdit:{hideEditTextBox:hide}},emit};
  type Inputs = Parameters<typeof createMindMapNavigation>;
  const nav = createMindMapNavigation({instance,assertActive:vi.fn()} as unknown as Inputs[0],
    {busy} as unknown as Inputs[1],{focus} as unknown as HTMLElement,() => 0,busy,() => false);
  expect(nav.select("a",false)).toBe(true);
  expect(nav.selectTopics!(["a","missing"])).toBe(false);
  expect(instance.renderer.activeNodeList).toEqual([a]);
  expect(emit).toHaveBeenCalledTimes(1);
  expect(hide).toHaveBeenCalledTimes(1);
  find.mockClear();
  expect(nav.selectTopics!(["a","b","a"],false)).toBe(true);
  expect(find).toHaveBeenCalledTimes(2);
  expect(emit).toHaveBeenCalledTimes(2);
  expect(a.updateNodeByActive).toHaveBeenCalledTimes(1);
  expect(b.updateNodeByActive).toHaveBeenCalledTimes(1);
  expect(instance.renderer.activeNodeList).toEqual([a,b]);
  expect(focus).not.toHaveBeenCalled();
  busy.mockReturnValueOnce(true);
  expect(nav.selectTopics!([])).toBe(false);
  expect(instance.renderer.activeNodeList).toEqual([a,b]);
  expect(nav.selectTopics!([])).toBe(true);
  expect(instance.renderer.activeNodeList).toEqual([]);
  expect(focus).toHaveBeenCalledWith({preventScroll:true});
});
