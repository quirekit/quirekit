import { ofdNamespace, sourceChildren } from "../xml/parse";
import type { SourceElement } from "../xml/types";
import { blockArchivePart, hasForeignArchiveElements, removeArchiveElement } from "./edits";
import type { ArchiveGotoResolver } from "./targets";
import type { ArchivePartEdits } from "./types";

/** Owners of native Actions covered by structural normalization. */
type Scope = "Document" | "Page" | "OutlineElem" | "drawing";

const clauses: Readonly<Record<Scope, string>> = {
  Document: "6.2.2 c",
  Page: "6.2.3 c",
  OutlineElem: "6.2.5 a",
  drawing: "6.3.3 b"
};
const externalEffects = new Set(["URI", "GotoA", "Sound", "Movie"]);

/**
 * Reads the prescribed choice after the optional action region. Unknown compound actions remain intact.
 * @param action - One direct element of an Actions container.
 * @returns The single standard action effect, if recognized.
 */
export function actionEffect(action: SourceElement): SourceElement | undefined {
  if (action.namespace !== ofdNamespace || action.localName !== "Action" || action.text.trim()) return;
  const first = action.children[0];
  const region = first?.namespace === ofdNamespace && first.localName === "Region";
  const effect = action.children[region ? 1 : 0];
  if (action.children.length !== (region ? 2 : 1) || effect?.namespace !== ofdNamespace) return;
  if ((effect.localName === "Goto" || externalEffects.has(effect.localName)) && !hasForeignArchiveElements(action)) return effect;
}

/**
 * Removes prohibited actions from one owner and preserves internal jumps unless the outline target is known missing.
 * @param owner - Standard Document, Page, OutlineElem or graphic object.
 * @param scope - Standard classification of that owner.
 * @param resolveGoto - Document-local target resolver.
 * @param part - Accumulated part edits and evidence.
 */
export function normalizeArchiveActions(owner: SourceElement, scope: Scope, resolveGoto: ArchiveGotoResolver, part: ArchivePartEdits): void {
  const clause = clauses[scope], containers = sourceChildren(owner, "Actions");
  if (containers.length > 1) {
    blockArchivePart(part, clause, `${owner.localName} 含重复 Actions，无法确认各动作的归属。`);
    return;
  }
  const container = containers[0];
  if (!container) return;
  if (!container.children.length || container.text.trim()) {
    blockArchivePart(part, clause, `${owner.localName} 的 Actions 内容无效。`);
    return;
  }
  const removed: { element: SourceElement; clause: string; message: string }[] = [];
  for (const action of container.children) {
    const effect = actionEffect(action);
    if (!effect) {
      blockArchivePart(part, clause, `${owner.localName} 含未知或无法安全解析的动作。`);
      continue;
    }
    if (effect.localName !== "Goto") {
      removed.push({ element: action, clause, message: `去除 ${owner.localName} 的 ${effect.localName} 动作。` });
    } else if (scope === "drawing") {
      blockArchivePart(part, clause, `${owner.localName} 的文档内跳转须转换为链接注释。`);
    } else {
      const target = resolveGoto(effect);
      if (scope === "OutlineElem" && target === "missing") {
        removed.push({ element: action, clause: "6.2.5 b", message: "去除跳转至不存在书签或页面的大纲动作。" });
      } else if (target !== "present") {
        blockArchivePart(part, scope === "OutlineElem" ? "6.2.5 b" : clause, `${owner.localName} 的文档内跳转目标无法确认。`);
      }
    }
    if (removed.at(-1)?.element === action) {
      const id = owner.attributes.get("ID")?.value;
      const locator = id && /^\d+$/u.test(id) ? " ID " + id : " @" + owner.outerStart;
      part.changes.push({ path: part.path, clause: "6.9 b",
        message: owner.localName + locator + " 移除 " + effect.localName + " 动作" });
    }
  }
  if (removed.length === container.children.length) {
    // The schema requires at least one Action whenever its optional wrapper exists.
    part.edits.push({ start: container.outerStart, end: container.outerEnd, value: "" });
    for (const change of removed) part.changes.push({ path: part.path, clause: change.clause, message: change.message });
  } else {
    for (const change of removed) removeArchiveElement(part, change.element, change.clause, change.message);
  }
}
