import { shallowRef, type Ref } from "vue";
import type { FlowchartEditor } from "@quirekit/flowchart-x6";
import type { FlowchartImage } from "@quirekit/flowchart";
import type { FlowMediaRequest } from "../../media/types";
import { applyFlowMedia, captureFlowMedia } from "../../media/request";

/** @param editor - Current controller. @param version - Content invalidation owner. @returns Captured insertion/replacement and explicit guarded apply. */
export function useFlowMediaDialog(editor: Ref<FlowchartEditor | undefined>, version: Ref<number>) {
  const request = shallowRef<FlowMediaRequest>();
  /** @param tab - Initial task tab. @param replace - Whether to capture one selected image. @returns Completion of source capture. */
  async function open(tab: "upload" | "icons", replace = false): Promise<void> {
    const owner = editor.value; if (!owner || owner.getState().readOnly || owner.getState().composing) return;
    const task = await captureFlowMedia(owner, version.value, tab, replace);
    if (owner !== editor.value || task.version !== version.value) throw new Error("编辑目标已改变，请重新打开");
    request.value = task;
  }
  /** @param image - Valid completed resource. Applies once to the source owner, never to a late replacement instance. */
  function apply(image: FlowchartImage): void {
    const task = request.value;
    if (!task) throw new Error("编辑目标已改变，请重新打开");
    applyFlowMedia(task, editor.value, version.value, image);
  }
  return { request, open, apply };
}
