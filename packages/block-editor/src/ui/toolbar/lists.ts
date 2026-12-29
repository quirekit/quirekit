import type { Editor } from "@quirekit/core";
import type { EditorListAction } from "@quirekit/editor-ui/formatting";
import { readBlockListFeature } from "../../lists/feature";

/** @param editor - Current document and installed list contribution. @param kind - Gallery family. @returns Presets and actions at the active selection. */
export function blockListGallery(editor: Editor, kind: "bullet" | "ordered") {
  const feature = readBlockListFeature(editor);
  const items = feature?.presets(editor).filter(item => item.kind === kind) ?? [];
  const selected = items.find(item => feature?.isPresetActive(editor, item.value))?.value ?? null;
  const scopes = [{ value: "singleLevel", label: "单级列表" }, { value: "multilevel", label: "多级列表" }];
  const canRestart = feature?.kind(editor.state.pm.selection.$from.parent, editor.state.doc) === "ordered";
  const actions: EditorListAction[] = [{ key: "none", label: "取消列表", variant: "ghost" }];
  if (kind === "ordered") actions.push({ key: "continue", label: "继续前一列表编号", disabled: !feature?.canContinue(editor.state.pm) });
  return { items, selected, scopes, actions, canRestart };
}
