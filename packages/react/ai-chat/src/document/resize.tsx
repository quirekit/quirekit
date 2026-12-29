import { useEffect, useRef, useState } from "react";
import { bindChatResize, chatResizeLabels, type AiChatLayout, type AiChatLocale } from "@quirekit/ai-chat/session";

/** @param props - Active desktop layout and language. @returns A divider enabled only by an opt-in editor frame. */
export function ChatResize({ layout, locale }: { layout: AiChatLayout; locale: AiChatLocale }) {
  const grip = useRef<HTMLDivElement>(null);
  const [bounds, set] = useState({ min:0, max:0, now:0, dragging:false });
  const text = chatResizeLabels(locale);
  // Discover the resizable host after the retained portal has returned from the phone overlay.
  useEffect(() => {
    if (grip.current) return bindChatResize(grip.current, layout, set);
  }, [layout]);
  return <div ref={grip} className="qk-ai-chat__resize" data-dragging={bounds.dragging || undefined}
    role={bounds.max ? "separator" : undefined} tabIndex={bounds.max ? 0 : undefined} aria-orientation="vertical"
    aria-label={text.label} title={text.title} aria-valuemin={bounds.min} aria-valuemax={bounds.max} aria-valuenow={bounds.now}/>;
}
