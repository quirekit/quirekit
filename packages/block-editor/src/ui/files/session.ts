import { blockFileError, downloadBlockFile, replaceBlockFile } from "./menu";
import type { BlockFileHost, BlockFileState } from "./types";

/**
 * @param read - Current owner and its attached file input.
 * @param publish - Present a confirmation or ongoing read without exposing editor internals.
 * @returns File commands for one mounted editor, independent of the view adapter.
 */
export function createBlockFileSession(read: () => BlockFileHost, publish: (state: BlockFileState) => void) {
  let pending: Parameters<typeof replaceBlockFile>[1] | undefined;
  let busy = false;
  /** @param command - Explicit file menu action. */
  function select(command: string): void {
    const {editor,input,title,editable,feedback} = read();
    if (command === "json" || command === "html" || command === "txt") feedback(downloadBlockFile(editor,title,command));
    else if (input && editable && !busy && !pending && (command === "import-json" || command === "import-txt")) {
      input.accept = command === "import-json" ? ".json" : ".txt";
      input.click();
    }
  }

  /** Only the document that requested the read may receive the result. */
  async function confirm(): Promise<void> {
    const {editor,editable} = read();
    if (!pending || !editable || busy) return;
    const target = pending;
    pending = undefined;
    busy = true;
    publish({busy});
    try {
      const title = await replaceBlockFile(editor,target,() => {
        const host = read();
        return host.input && host.editor === editor && host.editable ? host.title : undefined;
      });
      if (title !== undefined) read().rename(title);
      read().feedback("已导入，可撤销恢复原正文");
    } catch (error) {
      const host = read();
      if (host.input && host.editor === editor) host.feedback(error instanceof Error ? error.message : "导入失败，原文档已保留");
    } finally {
      busy = false;
      if (read().input) publish({busy});
    }
  }

  /** Capture a specific document revision before asking for confirmation. */
  function choose(): void {
    const {editor,input,title,editable,feedback} = read();
    const file = input?.files?.[0];
    if (!input || !file) return;
    input.value = "";
    if (busy || pending || !editable) return;
    const error = blockFileError(file,input.accept);
    if (error) return feedback(error);
    pending = {file,doc:editor.state.doc,title};
    if (editor.isEmpty && !title) void confirm();
    else publish({busy,pending:{name:file.name,backup:/\.json$/i.test(file.name)}});
  }

  /** Dismiss without changing the document, title or history. */
  function cancel(): void {
    pending = undefined;
    publish({busy});
  }
  return {select,choose,confirm,cancel};
}
