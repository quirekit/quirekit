import { useCallback, useState } from "react";
import { QuireIcon, QuireIconButton, useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { EditorWorkspaceDialog } from "@quirekit/editor-ui-react";
import { AiChatWorkspace } from "./workspace";
import type { AiChatPanelProps } from "./types";

/** @param props - Host session and panel visibility. @returns A docked assistant or a full-screen mobile conversation. */
export function AiChatPanel({ open, onClose, ...props }: AiChatPanelProps) {
  const [parent, setParent] = useState<HTMLElement | null>(null);
  const observe = useCallback((node: HTMLDivElement | null) => setParent(node?.parentElement ?? null), []);
  const narrow = useQuireNarrowLayout(parent, 560);
  const inherited = useQuireKitLocale(), en = (props.locale ?? inherited).startsWith("en");
  const title = en ? "Assistant" : "助手";
  if (!open) return null;
  return <div ref={observe} className="qk-layout-contents">
    {narrow ? <EditorWorkspaceDialog show onClose={onClose} size="max" title={title}>
      <AiChatWorkspace {...props} />
    </EditorWorkspaceDialog> : <aside aria-label={title} className="qk-layout-aside">
      <header className="qk-layout-spread">
        <strong>{title}</strong>
        <QuireIconButton variant="text" inline label={en ? "Close" : "关闭"} onClick={onClose}><QuireIcon name="close" size={16} /></QuireIconButton>
      </header>
      <AiChatWorkspace {...props} />
    </aside>}
  </div>;
}
