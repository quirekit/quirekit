import type { MindMapCommandOptions, MindMapEditorCommand } from "../../types";
import type { MindMapStructureCommand } from "@quirekit/mind-map";
import type { bindTopicNaming } from "../input/naming";
import type { MindMapCommandContext } from "./types";
import { mindMapStructureState } from "./state";
import { settleMindMapLayout } from "../layout";
import { setMindMapSelection } from "../../vendor/selection";
import { mindMapSiblingSide, pinMindMapBranchSides } from "./sides";

/** @param context - Instance-owned command authorities. @param reserve - Start cancellable insertion. @returns Serialized-intent implementation. */
export function createMindMapCommandHandler(context: MindMapCommandContext, reserve: ReturnType<typeof bindTopicNaming>["reserve"]) {
  const { instance, structure, assertWritable, assertActive, cancel } = context;
  /** @param command - Admitted command. @param options - Whether a created topic opens for typing. @returns Layout completion. */
  return async function applyCommand(command: MindMapEditorCommand, options: MindMapCommandOptions = {}): Promise<void> {
    assertWritable();
    const node = instance.renderer.activeNodeList[0];
    const nodes = [...instance.renderer.activeNodeList];
    cancel();
    if (["add-child", "add-sibling", "add-parent", "add-free"].includes(command)) {
      if (command !== "add-free" && nodes.length !== 1) return;
      const name = reserve();
      await insert(command);
      assertActive();
      const created = instance.renderer.activeNodeList[0];
      if (created && created !== node && options.editText !== false) await name(created);
      return;
    }
    if (Object.hasOwn(mindMapStructureState(instance), command)) {
      await structure.edit(command as MindMapStructureCommand, nodes.map(item => String(item.getData("uid")))); return;
    }
    if (command === "remove") { await structure.remove(nodes.map(item => String(item.getData("uid")))); return; }
    if (!["undo", "redo"].includes(command) && nodes.length !== 1) return;
    if (command === "edit-text") {
      if (node) await instance.renderer.textEdit.show({ node });
      return;
    }
    instance.renderer.textEdit.hideEditTextBox();
    // Flush the preceding edit before undo. This avoids upstream's delayed history
    // collection merging a programmatic edit with a subsequent command.
    instance.command.originAddHistory();
    if (command === "undo" || command === "redo") instance.execCommand(command === "undo" ? "BACK" : "FORWARD");
    else if (node && command === "toggle-collapse" && !node.isRoot && node.nodeData.children?.length) {
      instance.execCommand("SET_NODE_EXPAND", node, !node.getData("expand"));
    }
    await settleMindMapLayout(instance); assertActive();
    if (command === "undo" || command === "redo") {
      setMindMapSelection(instance, nodes.flatMap(previous => {
        const current = instance.renderer.findNodeByUid(String(previous.getData("uid"))); return current ? [current] : [];
      }));
    }
    instance.command.originAddHistory();
  };

  /** @param command - One of the four insertion intents. @returns Settled selection of the new topic. */
  async function insert(command: MindMapEditorCommand): Promise<void> {
    const { root, activeNodeList: [node] } = instance.renderer;
    if (command === "add-free") {
      const { x, y, scale } = instance.view;
      return structure.add({ x: (instance.width / 2 - x) / scale - root.left,
        y: (instance.height * 0.75 - y) / scale - root.top });
    }
    if (!node) return;
    if (command === "add-parent") return structure.edit(command, [String(node.getData("uid"))]);
    if (command === "add-sibling" && node.getData("_quirekitFree")) {
      return structure.add({ x: node.left - root.left, y: node.top - root.top + node.height + 48 });
    }
    if (command === "add-child") { pinMindMapBranchSides(instance); instance.execCommand("INSERT_CHILD_NODE", false, [node]); }
    else instance.execCommand("INSERT_NODE", false, [node], mindMapSiblingSide(node));
    await settleMindMapLayout(instance); assertActive();
    instance.command.originAddHistory();
  }
}
