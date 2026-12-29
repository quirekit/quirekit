import type { MindMapDocument } from "@quirekit/mind-map";
import type { MindMapEditorState } from "@quirekit/mind-map-simple";
import { mindEditorError } from "../../locale/errors";
import { mindEditorTranslator } from "../../locale/resolve";
import { readMindEditorFile } from "./read";
import type { MindEditorImportReport, MindFileOwner, MindFileState } from "./types";

/** @returns An empty gallery with no file retained. */
export function initialMindFileState(): MindFileState {
  return {reading:false, applying:false, pending:null, message:""};
}

/** @param state - Current canvas admission state. @returns Whether the document may be replaced. */
export function mindFileLocked(state: MindMapEditorState): boolean {
  return state.readOnly || state.composing || state.busy;
}

/**
 * @param host - Current document identity and language.
 * @param publish - Adapter state output. Disposed panels never receive callbacks.
 * @returns One template or import interaction, ending in a single undoable replacement.
 */
export function createMindFileSession(host: MindFileOwner, publish: (state: MindFileState) => void) {
  let state = initialMindFileState();
  const instance = host.editor;
  let active = true, importing = false;
  const live = () => active && instance === host.editor;
  /** @param patch - Active task progress. */
  function update(patch: Partial<MindFileState>) {
    if (!live()) return;
    state = {...state,...patch};
    publish(state);
  }
  /** @param report - Lightweight feedback that survives release of imported canvases. */
  function finish(report?: MindEditorImportReport) {
    if (!live()) return;
    active = false;
    host.close(report);
  }
  /** @param document - Reviewed portable content. @param report - Optional original file summary. @returns Settlement after fitting the final canvas. */
  async function apply(document: MindMapDocument, report?: MindEditorImportReport) {
    if (!live() || state.reading || state.applying || mindFileLocked(instance.getState())) return;
    update({applying:true,message:""});
    try {
      await instance.replaceDocument(document);
      if (!live()) return;
      await instance.fit();
      finish(report);
    } catch (reason) {
      if (live()) update({message:mindEditorTranslator(host.locale)("loadFailed",{reason:mindEditorError(reason,host.locale)})});
    } finally { update({applying:false}); }
  }
  /** @param index - User-selected sheet or the sole sheet in a file. @param file - Direct import or active workbook. @returns Import completion. */
  async function chooseSheet(index: number, file = state.pending) {
    const sheet = file?.sheets[index];
    if (file && sheet) await apply(sheet.document,{name:file.name,title:sheet.title || sheet.document.root.text,diagnostics:file.diagnostics});
  }
  /** @param file - User-selected source. @returns Reading completion, including automatic import of single-canvas sources. */
  async function open(file: File) {
    if (!live() || state.reading || state.applying || importing) return;
    importing = true;
    if (mindFileLocked(instance.getState())) return update({message:mindEditorTranslator(host.locale)("importUnavailable")});
    update({reading:true});
    try {
      const result = await readMindEditorFile(file);
      if (!live()) return;
      if (mindFileLocked(instance.getState())) {
        update({reading:false,message:mindEditorTranslator(host.locale)("importUnavailable")});
        return;
      }
      // A single-canvas source is an import intent, not a gallery choice.
      if (result.sheets.length === 1) {
        update({reading:false});
        await chooseSheet(0,result);
      } else update({reading:false,pending:result});
    } catch (reason) {
      if (live()) update({reading:false,message:mindEditorTranslator(host.locale)("readFailed",{
        reason:mindEditorError(reason,host.locale,"invalidFile")
      })});
    }
  }
  /** Close failures over a gallery in place; a failed one-shot import has no underlying choices. */
  function dismissError() {
    if (importing && !state.pending) finish();
    else update({message:""});
  }
  /** @param event - Native key routed to this surface instead of canvas shortcuts. */
  function keydown(event: KeyboardEvent) {
    event.stopPropagation();
    if (event.key !== "Escape" || event.isComposing || event.keyCode === 229 || state.message) return;
    event.preventDefault();
    if (!state.applying) finish();
  }
  return {open, apply, chooseSheet, keydown, dismissError,
    /** Close unless a replacement already owns the document. */
    close() { if (!state.applying) finish(); },
    /** Prevent stale file reads or a delayed fit from touching a later session. */
    dispose() { active = false; }
  };
}
