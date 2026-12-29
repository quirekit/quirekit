import { useEffect, useState } from "react";
import { chatWorkTime, type AiChatLocale, type TimedWork } from "@quirekit/ai-chat/session";

/**
 * @param work - Time bounds of one activity.
 * @param locale - Workspace language.
 * @returns Readable time. Only an active row subscribes to ticks.
 */
export function useElapsed(work: TimedWork, locale: AiChatLocale): string {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    if (!work.running) return;
    set(Date.now());
    const timer = setInterval(() => set(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [work.running]);
  return chatWorkTime(work, locale, now);
}
