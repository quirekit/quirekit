// @vitest-environment happy-dom
import { expect, it, vi } from "vitest";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { createWhiteboardRecovery } from "./workspace";
import type { WhiteboardDraftOptions, WhiteboardDraftRecord, WhiteboardDraftStore } from "./types";

/** @returns A token-checked in-memory store and a safe drawing adapter. */
function workspace() {
  const document = createWhiteboardDocument("board");
  const scene = {...document.scene,appState:{viewBackgroundColor:"#ffeecc"}};
  const stored = new Map<string,WhiteboardDraftRecord>();
  const store:WhiteboardDraftStore = {
    async load(key) { return stored.get(key) ?? null; },
    async save(key,token,value) {
      if ((stored.get(key)?.token ?? null) !== token) return false;
      stored.set(key,value); return true;
    },
    async remove(key,token) {
      if (stored.get(key)?.token !== token) return false;
      stored.delete(key); return true;
    }
  };
  const drafts:WhiteboardDraftOptions = {namespace:"embed",documentId:"one",store};
  const runtime = { captureDraft:vi.fn(() => scene), importScene:vi.fn(async (_source:string) => {}),setReadOnly:vi.fn() };
  const host = {runtime:() => runtime, readOnly:() => false, changed:vi.fn(), notify:vi.fn()};
  return {board:document,scene,stored,drafts,runtime,host,owner:createWhiteboardRecovery(host)};
}

it("restores only with explicit consent, checkpoints on pagehide and clears on host acceptance",async () => {
  const {board,scene,stored,drafts,runtime,host,owner} = workspace();
  await owner.start(board,drafts,document);
  owner.change();
  expect(runtime.captureDraft).not.toHaveBeenCalled();
  document.defaultView!.dispatchEvent(new Event("pagehide"));
  await vi.waitFor(() => expect(stored.size).toBe(1));
  await owner.start(board,drafts,document);
  expect(owner.snapshot().blocked).toBe(true);
  expect(await owner.clear()).toBe(false);
  expect(runtime.importScene).not.toHaveBeenCalled();
  await owner.restore();
  expect(runtime.importScene).toHaveBeenCalledWith(JSON.stringify(scene));
  expect(host.changed).toHaveBeenCalledOnce();
  expect(owner.snapshot().blocked).toBe(false);
  expect(await owner.clear()).toBe(true);
  owner.stop();
  expect(stored.size).toBe(0);
});

it("never imports conflicts, and does not remove another session's newer checkpoint",async () => {
  const {board,stored,drafts,runtime,host,owner} = workspace();
  await owner.start(board,drafts,document);
  owner.change();
  owner.stop();
  await vi.waitFor(() => expect(stored.size).toBe(1));
  await owner.start({...board,revision:1},drafts,document);
  expect(owner.snapshot().state?.status).toBe("conflict");
  await owner.restore();
  expect(runtime.importScene).not.toHaveBeenCalled();
  expect(host.changed).not.toHaveBeenCalled();
  const [key,record] = [...stored][0]!;
  stored.set(key,{...record,token:"new-tab"});
  await owner.discard();
  expect(owner.snapshot().blocked).toBe(true);
  expect(stored.get(key)?.token).toBe("new-tab");
  owner.stop();
});

it("does not persist when the host has not supplied a stable document identity",async () => {
  const {board,owner,runtime} = workspace();
  await owner.start(board,undefined,document);
  owner.change();
  owner.stop();
  expect(runtime.captureDraft).not.toHaveBeenCalled();
});

it("opens matching personal drafts in memory without saving, applying edits or replacing the observed token", async () => {
  const {board,scene,stored,drafts,runtime,host,owner} = workspace();
  await owner.start(board,drafts,document);
  owner.change();
  owner.stop();
  await vi.waitFor(() => expect(stored.size).toBe(1));
  const [key,record] = [...stored][0]!;
  await owner.start(board,drafts,document);
  expect(owner.opening(board, false)).toBe(board);
  expect(owner.opening(board, true)).toMatchObject({scene,preview:null});
  expect(owner.snapshot().blocked).toBe(false);
  expect(runtime.importScene).not.toHaveBeenCalled();
  expect(host.changed).not.toHaveBeenCalled();
  owner.stop();
  expect(stored.get(key)).toBe(record);
  await owner.start(board,{...drafts,insertion:true},document);
  expect(owner.opening(board,true)).toBe(board);
  owner.stop();
  await owner.start({...board,revision:1},drafts,document);
  expect(owner.opening(board,true)).toBe(board);
  expect(owner.snapshot().blocked).toBe(true);
  owner.stop();
});

it("resumes a local page without publishing camera data, and ignores invalid or mismatched bookmarks", async () => {
  const {board, stored, drafts, runtime, host} = workspace();
  const view = { pageId: "second", point: { x: 35, y: 400 }, k: 1.25, fitted: false, width: 320, height: 520 };
  const restoreView = vi.fn();
  const editor = { ...runtime, captureView: () => view, restoreView };
  const owner = createWhiteboardRecovery({ ...host, runtime: () => editor });
  await owner.start(board, drafts, document);
  owner.opening(board, true);
  owner.change();
  window.dispatchEvent(new Event("pagehide"));
  await vi.waitFor(() => expect(stored.size).toBe(1));
  const [key, record] = [...stored.entries()][0]!;
  expect(record.view).toEqual(view);
  expect(record.scene).not.toHaveProperty("view");
  stored.set(key, { ...record, view: { ...view, k: Infinity } });
  await owner.start(board, drafts, document);
  expect(owner.opening(board, true).scene).toEqual(record.scene);
  owner.restoreView();
  expect(restoreView).not.toHaveBeenCalled();
  const next = { ...board, revision: 2, scene: record.scene };
  expect(await owner.clear(next)).toBe(true);
  expect(stored.size).toBe(0);
  await owner.start(next, drafts, document);
  owner.opening(next, true);
  owner.restoreView();
  expect(restoreView).toHaveBeenCalledWith(view);
  await owner.start(board, drafts, document);
  owner.opening(board, true);
  owner.restoreView();
  expect(restoreView).toHaveBeenCalledTimes(1);
  owner.stop();
});
