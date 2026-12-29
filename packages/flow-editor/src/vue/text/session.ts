import { shallowRef, type Ref } from "vue";
import type { FlowchartNodeContent, FlowchartTextSpan } from "@quirekit/flowchart";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import { createFlowTextTarget } from "../../ui/text/target";
import type { FlowTextRequest } from "../../ui/text/types";

/** @param editor - Current controller. @param version - Content invalidation. @returns Atomic guarded partial-caption dialog. */
export function useFlowTextDialog(editor: Ref<FlowchartEditor | undefined>, version: Ref<number>) {
  const request = shallowRef<FlowTextRequest>(), memberRequest = shallowRef<FlowTextRequest>();
  const target = createFlowTextTarget(() => editor.value, () => version.value);
  /** @returns Completion of source capture and opening. */
  async function open(): Promise<void> { request.value = await target.open(); }
  /** @param text - Draft text. @param spans - Draft ranges. */
  function apply(text: string, spans: readonly FlowchartTextSpan[]): void { target.apply(request.value, text, spans); }
  /** @returns A structured member editor for this selection. */
  async function openMembers(): Promise<void> { memberRequest.value = await target.open("edit-members"); }
  /** @param content - Complete class or entity draft. */
  function applyMembers(content: FlowchartNodeContent): void { target.members(memberRequest.value, content); }
  return { request, open, apply, memberRequest, openMembers, applyMembers };
}
