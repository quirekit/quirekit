import { setMindMapSelection } from "../../vendor/selection";
import type { SimpleInstance, SimpleNode, SimpleTree } from "../../vendor/types";
import { settleMindMapLayout } from "../layout";

/**
 * Owns Escape for exactly one naming session. A normal close commits and drops the reservation.
 * @param instance - Renderer and its private history.
 * @param mount - Focus boundary for continued typing.
 * @param assertActive - Guard against late work after disposal.
 * @param draftChanged - Host recovery checkpoint invalidation.
 * @returns Insertion hooks, queued cancellation and teardown.
 */
export function bindTopicNaming(instance: SimpleInstance, mount: HTMLElement, assertActive: () => void, draftChanged?: () => void) {
  const { command, renderer } = instance, edit = renderer.textEdit;
  let rollback: (() => Promise<void>) | undefined;
  /** Any close, including blur and save, ends ownership of the insertion. */
  function release(): void { rollback = undefined; }
  instance.on("hide_text_edit", release);

  /**
   * The pinned renderer replaces its string array on every push, including at the history limit.
   * Keep that immutable reference, including the redo tail, without serializing another document.
   * @returns Handler to name the inserted topic after layout.
   */
  function reserve() {
    edit.hideEditTextBox();
    command.originAddHistory();
    const { history, activeHistoryIndex } = command;
    const ids = renderer.activeNodeList.map(node => String(node.getData("uid")));
    /** @param node - New selected topic. @returns Completion of the naming request. */
    return async function name(node: SimpleNode): Promise<void> {
      const inserted = command.history;
      await edit.show({ node });
      if (inserted === history || edit.getCurrentEditNode() !== node) return;
      /** Restores the previous tree and selection only while this insertion owns history. */
      rollback = async () => {
        const previous = history[activeHistoryIndex];
        if (!previous || command.history !== inserted || command.activeHistoryIndex !== inserted.length - 1) return;
        const tree = JSON.parse(previous) as SimpleTree;
        setMindMapSelection(instance, [], false);
        command.history = history;
        command.activeHistoryIndex = activeHistoryIndex;
        instance.updateData(tree);
        await settleMindMapLayout(instance);
        assertActive();
        setMindMapSelection(instance, ids.flatMap(id => {
          const restored = renderer.findNodeByUid(id);
          return restored ? [restored] : [];
        }));
        instance.emit("back_forward", activeHistoryIndex, history.length);
        instance.emit("data_change", tree);
      };
    };
  }

  /** @returns Completion of reverting the open title and any provisional insertion. */
  async function cancel(): Promise<void> {
    assertActive();
    const node = edit.getCurrentEditNode(), input = edit.textEditNode;
    if (!node || !input) return;
    const restore = rollback;
    // Close through the normal renderer to cancel its pending projection and restore the SVG.
    // A text node preserves embedded and trailing newlines without interpreting markup.
    input.textContent = String(node.getData("text") ?? "");
    edit.hideEditTextBox();
    if (restore) await restore();
    assertActive();
    mount.focus({ preventScroll: true });
    draftChanged?.();
  }
  return { reserve, cancel, dispose: () => { release(); instance.off("hide_text_edit", release); } };
}
