import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { useState, type ReactNode } from "react";
import { QuireDialogContent, QuireDialogRoot, QuireTaskPanel } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";

/** @param props - One source-bound workspace. @returns A bottom task on mobile, a focused dialogue otherwise. */
export function Surface({ title, footer, children, close, initialFocus, size = "small", error = "" }: { title: string; error?: string; initialFocus?:() => HTMLElement | null; size?: "small" | "medium" | "large"; footer?: ReactNode; children: ReactNode; close: () => void }) {
  const { mobile, editor } = useMdControls();
  const [bottom] = useState(mobile), ready = useMenuTaskReady();
  /** @param open - Visibility requested by escape, the backdrop or the close action. */
  function change(open: boolean): void { if (!open) close(); }
  return bottom ? <QuireTaskPanel title={title} open={ready} presentation="bottom" footer={footer} onOpenChange={change}
    anchorEl={() => editor?.element ?? null} finalFocusEl={() => editor?.element.querySelector<HTMLElement>("[contenteditable=true]") ?? null}>
    <div data-qk-not-prose>{children}{error && <p role="alert" className="text-qk-danger-text">{error}</p>}</div>
  </QuireTaskPanel> : <QuireDialogRoot {...(initialFocus && {initialFocusEl:initialFocus})}
    restoreFocus={false} closeOnInteractOutside={false} open={ready} onOpenChange={change}>
    <QuireDialogContent title={title} size={size} {...(size !== "large" && {height: "auto" as const})} errorText={error} footer={footer} data-qk-not-prose>{children}</QuireDialogContent>
  </QuireDialogRoot>;
}
