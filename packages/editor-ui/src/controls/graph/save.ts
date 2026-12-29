import { rasterizeEditorGraph } from "../object/raster";
import type { EditorGraphResult, EditorGraphSave, EmbeddedGraphEngine } from "./types";

/**
 * @param options - Session-scoped editor and host transaction for one save attempt.
 * @returns A result code for the local product catalog. Errors preserve the original draft.
 */
export async function commitEditorGraph<Source, Engine extends EmbeddedGraphEngine>(
  options: EditorGraphSave<Source,Engine>
): Promise<EditorGraphResult | "composing"> {
  const {engine,request,owner,background,signal,prepare,freeze,preserveSelection} = options;
  signal.throwIfAborted();
  const state = engine.getState();
  if (state.composing) return "composing";
  if (state.readOnly) return "readonly";

  // Export first so pending text and field drafts enter the same source as the rendered preview.
  const restore = preserveSelection?.(engine);
  const snapshot = await engine.exportSvg();
  signal.throwIfAborted();
  engine.setReadOnly(true);
  let accepted = false;
  try {
    freeze?.(true);
    const raster = await rasterizeEditorGraph(snapshot,owner,background);
    signal.throwIfAborted();
    const next = await prepare(request.document,raster,signal);
    signal.throwIfAborted();
    const result = await request.commit(next);
    signal.throwIfAborted();
    accepted = result === "saved";
    if (accepted && options.accepted) {
      await options.accepted();
      signal.throwIfAborted();
    }
    return result;
  } finally {
    // A discarded editor cannot be touched. A rejected one keeps ownership of the original selection.
    if (!signal.aborted) {
      engine.setReadOnly(false);
      freeze?.(false);
      if (!accepted) restore?.();
    }
  }
}
