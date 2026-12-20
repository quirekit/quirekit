import { createClipboardWriter, type ClipboardFeedback } from "@quirekit/ui/shared";
import { useLayoutEffect, useState } from "react";

/**
 * Share the clipboard write lock and confirmed feedback with custom copy controls.
 * @param source - Read the displayed source identity without computing the text to copy.
 * @returns Feedback for the current source and a guarded copy action.
 */
export function useClipboardAction(source: () => unknown) {
  const identity = source();
  const [status, setStatus] = useState<ClipboardFeedback>("idle");
  const [writer] = useState(() => createClipboardWriter(setStatus));
  useLayoutEffect(() => writer.reset(), [identity, writer]);
  useLayoutEffect(() => writer.dispose, [writer]);
  return { copied: status === "copied", copying: status === "copying", error: status === "error", copy: writer.copy };
}
