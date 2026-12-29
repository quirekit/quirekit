// @vitest-environment happy-dom
import { createFlowchartNode } from "@quirekit/flowchart";
import { expect, it, vi } from "vitest";
import { bindFlowTextDraft, createFlowTextDraft, flowTextControls } from "./draft";

it("projects inherited formats and keeps invalid UTF-16 ranges and IME edits away from the source", async () => {
  const node = createFlowchartNode("one", "process", { x:0, y:0 }, "A😀B");
  const caption = { ...node, style:{ ...node.style, bold:true } };
  let state = createFlowTextDraft(caption);
  const actions = bindFlowTextDraft(state, next => { state = next; });
  const input = document.createElement("textarea");
  input.value = caption.text;
  document.body.append(input);
  try {
    input.setSelectionRange(1, 2);
    actions.capture(input);
    expect(flowTextControls(state, "en").pressed).toEqual(["bold"]);
    actions.toggle([]);
    expect(state.error).toBe("请选择一段完整文字");
    expect(state.node).toBe(caption);

    input.setSelectionRange(1, 3);
    actions.capture(input);
    actions.fields({ size:"24", composing:true });
    actions.size();
    const apply = vi.fn(), close = vi.fn();
    actions.save(apply, close);
    expect(apply).not.toHaveBeenCalled();
    expect(state.node).toBe(caption);
    actions.fields({ composing:false });
    actions.size();
    actions.toggle([]);
    await Promise.resolve();
    expect(document.activeElement).toBe(input);
    expect([input.selectionStart,input.selectionEnd]).toEqual([1,3]);
    expect(state.node.textSpans).toEqual([{ from:1, to:3, fontSize:24, bold:false }]);
    expect(state.error).toBe("");
    expect(caption.textSpans).toBeUndefined();

    actions.fields({ link:"invalid" });
    actions.link();
    expect(state.error).toBe("链接仅支持 http、https 或 mailto 地址");
    actions.clear();
    expect(state.node.textSpans).toEqual([]);
    actions.save(() => { throw new Error("stale"); },close);
    expect(state.error).toBe("stale");
    expect(close).not.toHaveBeenCalled();
    actions.save(apply,close);
    expect(apply).toHaveBeenCalledExactlyOnceWith(caption.text,[]);
    expect(close).toHaveBeenCalledOnce();
  } finally { input.remove(); }
});
