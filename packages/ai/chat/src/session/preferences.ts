import type { AiChatMessage, AiChatWorkspaceOptions } from "../types";

const key = "quirekit.ai.preferences.v1";

/** @param scope - Explicit host project key or document identity. @returns Explicit local preferences only. */
export function readPreferences(scope?: string) {
  try {
    return { personal: localStorage.getItem(key) ?? "", project: scope ? localStorage.getItem(key + ".project." + scope) ?? "" : "",
      parallel: !!scope && localStorage.getItem(key + ".helpers." + scope) === "yes" };
  } catch { return { personal: "", project: "", parallel: false }; }
}

/** @param scope - Current project only. @param value - Text deliberately entered by the person.
 * @returns Whether persistence succeeded.
 */
export function writePreferences(scope: string | undefined, value: ReturnType<typeof readPreferences>): boolean {
  try {
    const set = (name: string, text: string) => text ? localStorage.setItem(name, text.trim().slice(0, 600)) : localStorage.removeItem(name);
    set(key, value.personal);
    if (scope) {
      set(key + ".project." + scope, value.project);
      set(key + ".helpers." + scope, value.parallel ? "yes" : "");
    }
    return true;
  } catch { return false; }
}

/** @param options - Current editor. @param prompt - Actual user goal. @param messages - Recent helper outcomes.
 * @returns Only opted-in preferences and a workload-dependent concurrency ceiling.
 */
export function taskPreferences(options: AiChatWorkspaceOptions, prompt: string, messages: readonly AiChatMessage[]) {
  const saved = readPreferences(options.projectKey ?? options.documentKey);
  const preferences = [saved.personal, saved.project].map(v => v.trim().slice(0, 600)).filter(Boolean).join("\n");
  if (!options.parallelPlanning) return { preferences };
  const pages = Number(/(\d{1,4})\s*(?:页|slides|pages)/iu.exec(prompt.replace(/第\s*\d+\s*页/gu, ""))?.[1] ?? 0);
  const serial = /(?:不(?:要|用|允许|需)?|禁止|关闭)并行|串行|依次处理|sequentially|without helpers|no parallel/iu.test(prompt);
  const large = pages >= 8 || /并行|in parallel|整套|全稿|entire deck/iu.test(prompt);
  // Avoid spawning a second wave after a failed group. The parent verifies and completes outstanding work.
  const failed = messages.slice(-4).some(message => message.parts?.some(part => part.kind === "tasks" && part.parallel &&
    part.steps.some(step => step.state === "failed")));
  const helperLimit = saved.parallel && large && !serial && !failed ? (pages >= 16 ? 3 : 2) : 0;
  return { preferences, helperLimit };
}
