// @vitest-environment happy-dom
import { act, createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createBrowserSealLibraryStore } from "@quirekit/seal/browser";
import { expect, it, vi } from "vitest";
import { useEditorSealLibrary } from "./state";

it("retains a failed creation identity, then edits and removes that same appearance",async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  const root = createRoot(document.createElement("div"));
  const store = createBrowserSealLibraryStore(undefined);
  const createId = vi.fn(() => "appearance");
  let library!:ReturnType<typeof useEditorSealLibrary>;
  /** @returns A strictly mounted client for the appearance lifecycle. */
  function Library() { library = useEditorSealLibrary(store,createId);return null; }
  try {
    await act(async () => root.render(createElement(StrictMode,null,createElement(Library))));
    await act(async () => library.create("signature"));
    const draft = {kind:"signature",name:"Signature",png:Uint8Array.of(1),size:{width:36,height:12},
      source:{kind:"typed",text:"Ada",font:"KaiTi",color:"#000"}} as const;
    vi.spyOn(store,"list").mockRejectedValueOnce(new Error("Refresh failed"));
    await act(async () => { await expect(library.saveItem(draft)).rejects.toThrow("Refresh failed"); });
    expect(library.selection?.kind).toBe("signature");
    await act(async () => { await library.saveItem(draft); library.close(); });
    expect(createId).toHaveBeenCalledTimes(1);
    expect(library.items).toHaveLength(1);
    await act(async () => library.edit(library.items[0]!));
    await act(async () => { await library.saveItem({...draft,name:"Signed"}); library.close(); });
    expect(library.items[0]).toMatchObject({id:"appearance",name:"Signed"});
    await act(async () => library.remove(library.items[0]!));
    expect(library.items).toEqual([]);
  } finally {
    await act(async () => root.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  }
});
