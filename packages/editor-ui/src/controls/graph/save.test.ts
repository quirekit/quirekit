import { expect, it, vi } from "vitest";
import { rasterizeEditorGraph } from "../object/raster";
import { commitEditorGraph } from "./save";
import { storeEditorGraphPreview } from "./upload";
import type { EditorGraphSave, EmbeddedGraphEngine } from "./types";

vi.mock("../object/raster", () => ({rasterizeEditorGraph:vi.fn()}));

/** @returns Observable publish boundaries with a single host-owned target. */
function session() {
  const lifetime = new AbortController(), restore = vi.fn();
  const snapshot = {source:"latest",svg:"vector",width:10,height:20};
  const preview = {...snapshot,dataUrl:"data:image/png;base64,YQ=="};
  vi.mocked(rasterizeEditorGraph).mockResolvedValue(preview);
  const engine = {
    getState:vi.fn(() => ({composing:false,readOnly:false})),
    setReadOnly:vi.fn(),
    exportSvg:vi.fn(async () => snapshot)
  };
  const request = {document:"original",commit:vi.fn(() => "saved" as const),release:vi.fn()};
  const options = {
    engine, request, owner:{} as Document, signal:lifetime.signal, background:"white",
    freeze:vi.fn(), preserveSelection:() => restore, prepare:vi.fn(() => "published")
  } satisfies EditorGraphSave<string,EmbeddedGraphEngine>;
  return {options,lifetime,request,engine,restore,snapshot,preview};
}

it("leaves the input owner undisturbed during composition and read-only access", async () => {
  const {options,engine} = session();
  engine.getState.mockReturnValueOnce({composing:true,readOnly:false}).mockReturnValueOnce({composing:false,readOnly:true});
  await expect(commitEditorGraph(options)).resolves.toBe("composing");
  await expect(commitEditorGraph(options)).resolves.toBe("readonly");
  expect(engine.exportSvg).not.toHaveBeenCalled();
  expect(options.freeze).not.toHaveBeenCalled();
});

it("prepares a single source-bound preview, then restores the editable selection on conflict", async () => {
  const {options,request,engine,restore,snapshot,preview} = session();
  const commit = vi.fn(() => "conflict" as const);
  await expect(commitEditorGraph({...options,request:{...request,commit}})).resolves.toBe("conflict");
  expect(engine.exportSvg).toHaveBeenCalledTimes(1);
  expect(rasterizeEditorGraph).toHaveBeenCalledWith(snapshot,options.owner,"white");
  expect(options.prepare).toHaveBeenCalledWith("original",preview,options.signal);
  expect(commit).toHaveBeenCalledWith("published");
  expect(options.freeze.mock.calls).toEqual([[true],[false]]);
  expect(engine.setReadOnly.mock.calls).toEqual([[true],[false]]);
  expect(restore).toHaveBeenCalledOnce();
  await expect(commitEditorGraph(options)).resolves.toBe("saved");
  expect(restore).toHaveBeenCalledOnce();
});

it("cannot commit or touch the editor after an unmount during upload", async () => {
  const {options,request,engine,lifetime,restore} = session();
  options.prepare.mockImplementation(() => { lifetime.abort(); return "abandoned"; });
  await expect(commitEditorGraph(options)).rejects.toThrow();
  expect(request.commit).not.toHaveBeenCalled();
  expect(engine.setReadOnly.mock.calls).toEqual([[true]]);
  expect(restore).not.toHaveBeenCalled();
});

it("keeps inline PNG bytes on storage failure but never publishes an unvalidated address", async () => {
  const {preview,lifetime} = session();
  const original = {title:"diagram",preview};
  const validate = vi.fn(() => { throw new Error("bad link"); });
  await expect(storeEditorGraphPreview(original,async () => { throw new Error("offline"); },lifetime.signal,validate)).resolves.toBe(original);
  expect(validate).not.toHaveBeenCalled();
  await expect(storeEditorGraphPreview(original,async () => "invalid",lifetime.signal,validate)).rejects.toThrow("bad link");
  expect(validate).toHaveBeenCalledWith({title:"diagram",version:2,preview:{width:10,height:20,url:"invalid"}});
});
