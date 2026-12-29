import { useRef, useState } from "react";
import { mindEditorError, type MindEditorTranslate } from "@quirekit/mind-editor/controls";
import { MindFeedback } from "../files/feedback";

/**
 * @param locale - Instance language.
 * @param t - Instance message catalog.
 * @returns A panel-local failed action with focus restoration, separate from editor lifecycle failures.
 */
export function useMindPanelFeedback(locale: string, t: MindEditorTranslate) {
  const root = useRef<HTMLDivElement>(null);
  const control = useRef<HTMLElement | null>(null);
  const [message,setMessage] = useState("");
  /** @param action - A sync validation or async workspace operation.
   * @param target - Control that requested the operation, when known.
   * @returns Completion with failures shown to the user in the current panel only. */
  async function execute(action: () => unknown, target?: HTMLElement | null): Promise<void> {
    const active = root.current?.ownerDocument.activeElement;
    try { await action(); }
    catch (reason) {
      if (!root.current) return;
      control.current = target ?? (active instanceof HTMLElement ? active : null);
      setMessage(mindEditorError(reason,locale));
    }
  }
  const feedback = <MindFeedback t={t} message={message} title={t("failed")} close={() => setMessage("")}
    finalFocusEl={() => control.current?.isConnected ? control.current : root.current}/>;
  return {root, execute, feedback};
}
