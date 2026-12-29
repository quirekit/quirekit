// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";
import { useOfficeDocument } from "./document";

it("keeps local source ownership across rename and ignores rejected or cancelled opens", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const root = createRoot(document.createElement("div"));
  const original = {id:"host"}, imported = {id:"imported"};
  const decode = vi.fn(async (file:File) => {
    if (!file.size) throw new Error("Empty");
    if (file.name === "cancelled.pdf") return null;
    return {document:imported,backing:file};
  });
  let state!: ReturnType<typeof useOfficeDocument<typeof original, File>>;
  /** @param props - Ownership of the current immutable document. @returns No view needed. */
  function Host({hosted}:{hosted:boolean}) {
    state = useOfficeDocument(original,"draft.xlsx",{open:decode,hosted});
    return null;
  }
  try {
    await act(() => root.render(createElement(StrictMode,null,createElement(Host,{hosted:false}))));
    const file = new File(["sample"],"sample.xlsx");
    const request = new AbortController();
    await act(() => { void state.files.open!(file,request.signal); request.abort(); });
    expect(state.document).toBe(original);
    await act(() => state.files.open!(file,new AbortController().signal));
    await act(() => state.files.rename!(" new.xlsx "));
    expect(state.document).toBe(imported);
    expect(state.title).toBe("new.xlsx");
    expect(state.backing).toBe(file);
    await act(async () => {
      await expect(state.files.open!(new File(["pdf"],"cancelled.pdf"),new AbortController().signal)).resolves.toBeUndefined();
    });
    expect(state.document).toBe(imported);
    expect(state.title).toBe("new.xlsx");
    expect(state.backing).toBe(file);
    await expect(state.files.open!(new File([],"empty.xlsx"),new AbortController().signal)).rejects.toThrow("Empty");
    expect(state.document).toBe(imported);
    await act(() => root.render(createElement(StrictMode,null,createElement(Host,{hosted:true}))));
    expect(state.files.open).toBeUndefined();
    expect(state.document).toBe(original);
    expect(state.title).toBe("draft.xlsx");
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});

it("allows a host to start without a decoded document",async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const root = createRoot(document.createElement("div"));
  let state!: ReturnType<typeof useOfficeDocument<undefined>>;
  /** @returns Only the file commands are exercised. */
  function Host() {
    state = useOfficeDocument(undefined,"Blank.pptx",{open:async () => null});
    return null;
  }
  try {
    await act(() => root.render(createElement(Host)));
    expect(state.title).toBe("Blank.pptx");
    await act(() => state.files.rename!("Renamed.pptx"));
    expect(state.title).toBe("Renamed.pptx");
  } finally {
    await act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
