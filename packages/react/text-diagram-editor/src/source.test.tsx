// @vitest-environment happy-dom
import { act, createRef } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import type { DiagramSourceEditor, DiagramSourceValue } from "@quirekit/text-diagram-editor/controls";
import { DiagramSource } from "./source";

it("synchronizes a controlled diagram without echo and routes local edits to the current listener", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.body.appendChild(document.createElement("div"));
  const root = createRoot(host);
  const ref = createRef<DiagramSourceEditor>();
  const initial = vi.fn(), updated = vi.fn(), onLimit = vi.fn();
  const value: DiagramSourceValue = { language: "mermaid", source: "graph LR", label: "Source", disabled: false };
  try {
    await act(async () => root.render(<DiagramSource ref={ref} value={value} onChange={initial} onLimit={onLimit} />));
    const view = ref.current!.view;
    const source = "graph LR\nA --> B";
    await act(async () => root.render(<DiagramSource ref={ref} value={{ ...value, source }} onChange={updated} onLimit={onLimit} />));
    expect(ref.current!.view).toBe(view);
    expect(view.state.doc.toString()).toBe(source);
    expect(updated).not.toHaveBeenCalled();
    view.dispatch({ changes: { from: source.length, insert: "\nB --> C" } });
    expect(updated).toHaveBeenCalledExactlyOnceWith(source + "\nB --> C");
    expect(initial).not.toHaveBeenCalled();
    await act(async () => root.render(null));
    expect(ref.current).toBeNull();
    expect(view.dom.isConnected).toBe(false);
  } finally {
    await act(async () => root.unmount());
    host.remove();
    vi.unstubAllGlobals();
  }
});
