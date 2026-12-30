import { parseFlowchart, serializeFlowchart } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";

/** @returns The locally chosen file, or no file on cancellation. */
function chooseSource(): Promise<File | undefined> {
  return new Promise((resolve) => {
    const picker = document.createElement("input");
    picker.type = "file";
    picker.accept = ".json,application/json";
    picker.onchange = () => resolve(picker.files?.[0]);
    picker.oncancel = () => resolve(undefined);
    picker.click();
  });
}

/**
 * @param editor - Current writable controller.
 * @param revision - Owning host's base revision, independent of the file on disk.
 * @returns One undoable replacement, or no change when cancelled.
 */
export async function openSource(editor: FlowchartEditor, revision: number): Promise<void> {
  const blocked = () => {
    const state = editor.getState();
    return state.composing || state.readOnly || state.presenting;
  };
  if (blocked()) return;
  const [file, before] = await Promise.all([chooseSource(), editor.getDocument()]);
  if (!file) return;
  const source = await readSource(file);
  if (blocked() || serializeFlowchart(await editor.getDocument()) !== serializeFlowchart(before))
    throw new Error("流程图已变化，请重新打开文件");
  editor.replaceDocument({ ...source, revision });
  editor.fit();
}

/** @param file - Selected source, never a template or library.
 * @returns A complete immutable chart before any editor mutation. */
async function readSource(file: File) {
  try {
    if (file.size > 12_000_003) throw new RangeError();
    return parseFlowchart(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
  } catch {
    throw new Error("请选择有效的 QuireKit 流程图源文件");
  }
}
