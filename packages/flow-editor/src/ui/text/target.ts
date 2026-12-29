import { canFormatFlowchartText, type FlowchartNodeContent, type FlowchartTextSpan } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowTextRequest } from "./types";

const stale = "编辑目标已改变，请重新打开";

/** @param owner - Latest editor. @returns Editable single selection, independent of framework state. */
function selected(owner: FlowchartEditor | null | undefined): string | undefined {
  const state = owner?.getState();
  return state && !state.readOnly && !state.composing && !state.selectionLocked && state.selectedIds.length === 1
    ? state.selectedIds[0] : undefined;
}

/** @param current - Mounted source owner. @param version - Synchronous content version.
 * @returns Snapshot capture and guarded atomic confirmation for a local text draft. */
export function createFlowTextTarget(current: () => FlowchartEditor | null | undefined, version: () => number) {
  /** @param owner - Opening graph identity. @param id - Opening selection. @returns Whether that owner still selects the node. */
  function matches(owner: FlowchartEditor, id: string): boolean {
    return owner === current() && selected(owner) === id;
  }
  /** @param request - Opening snapshot. @returns Revalidated target before any mutation. */
  function check(request: FlowTextRequest | undefined): FlowTextRequest {
    if (!request || !matches(request.owner, request.node.id) || request.version !== version()) throw new Error(stale);
    return request;
  }
  return {
    /** @param mode - Ordinary caption or structured class/entity. @returns One snapshot read on explicit opening. */
    async open(mode: "rich-text" | "edit-members" = "rich-text"): Promise<FlowTextRequest | undefined> {
      const owner = current(), id = selected(owner);
      if (!owner || !id) return;
      const revision = version(), source = await owner.getDocument();
      if (!matches(owner, id) || version() !== revision) throw new Error(stale);
      const node = source.nodes.find(item => item.id === id);
      if (!node) throw new Error(stale);
      if (mode === "edit-members" && !(node.entity || node.uml)) return;
      if (mode === "rich-text" && !canFormatFlowchartText(node)) throw new Error("请选择普通文字节点");
      return { owner, version: revision, node };
    },
    /** @param request - Opening snapshot. @param text - Complete caption. @param spans - Final override ranges. */
    apply(request: FlowTextRequest | undefined, text: string, spans: readonly FlowchartTextSpan[]): void {
      const { owner, node } = check(request);
      owner.setTextContent(node.id, text, spans, node);
    },
    /** @param request - Opening selection. @returns Whether a structured member panel can stay open. */
    active(request: FlowTextRequest): boolean { return matches(request.owner, request.node.id); },
    /** @param request - Structured node snapshot. @param content - One complete entity or class draft. */
    members(request: FlowTextRequest | undefined, content: FlowchartNodeContent): void {
      const { owner, node } = check(request);
      owner.setNodeContent(node.id, content, node);
    },
  };
}

/** @param event - Native dialog Escape. A pending candidate must be dismissed before the entire draft. */
export function guardFlowDialogEscape(event: KeyboardEvent): void {
  if (event.isComposing || event.keyCode === 229) event.preventDefault();
}
