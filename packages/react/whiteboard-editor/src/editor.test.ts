// @vitest-environment happy-dom
import { act, createElement, createRef, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { expect, it, vi } from "vitest";
import { WhiteboardEditor, type WhiteboardEditorHandle, type WhiteboardDraftStore } from "./index";

const runtime = vi.hoisted(() => ({
  destroy: vi.fn(), setReadOnly: vi.fn(), setTheme: vi.fn(), setLocale: vi.fn(),
  snapshot: vi.fn(), importScene: vi.fn()
}));
vi.mock("@quirekit/whiteboard-editor/controls", async () => ({
  ...await vi.importActual<typeof import("@quirekit/whiteboard-editor/controls")>("@quirekit/whiteboard-editor/controls"),
  createWhiteboardWorkspace: async () => runtime
}));

it("blocks publishing a conflicted draft and releases only the active document on a host identity change", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const host = document.createElement("div"), root = createRoot(host);
  const source = createWhiteboardDocument("board");
  const record = { version: 1, updatedAt: 1, token: "old", base: "0".repeat(64), scene: source.scene };
  const load = vi.fn(async (key: string) => key.includes('"first"') ? record : null);
  const store: WhiteboardDraftStore = { load, save: vi.fn(), remove: vi.fn() };
  const ref = createRef<WhiteboardEditorHandle>(), pending = vi.fn();
  /** @param documentId - Parent document containing the same board. @returns A board with inline options. */
  function board(documentId: string) {
    return createElement(StrictMode, null, createElement(WhiteboardEditor, {
      document: source, drafts: { namespace: "embed", documentId, store },
      ref, onDraftPending: pending, header: false
    }));
  }
  try {
    await act(async () => root.render(board("first")));
    await act(async () => { await vi.waitFor(() => expect(load).toHaveBeenCalledOnce()); });
    expect(host.querySelector(".qk-whiteboard-editor__menu")).toBeTruthy();
    expect(pending).toHaveBeenLastCalledWith(true);
    await expect(ref.current!.snapshot()).rejects.toMatchObject({ code: "recoveryRequired" });
    expect(await ref.current!.clearDraft()).toBe(false);
    expect(runtime.snapshot).not.toHaveBeenCalled();
    await act(async () => root.render(board("first")));
    expect(runtime.destroy).not.toHaveBeenCalled();
    await act(async () => root.render(board("second")));
    await act(async () => { await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2)); });
    expect(host.querySelector(".qk-whiteboard-editor__menu")).toBeNull();
    expect(runtime.destroy).toHaveBeenCalledOnce();
    expect(pending).toHaveBeenLastCalledWith(false);
    expect(runtime.importScene).not.toHaveBeenCalled();
    expect(store.remove).not.toHaveBeenCalled();
    await ref.current!.snapshot();
    expect(runtime.snapshot).toHaveBeenCalledOnce();
  } finally {
    await act(async () => root.unmount());
    vi.unstubAllGlobals();
  }
});
