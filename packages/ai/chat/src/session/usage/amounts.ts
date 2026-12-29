/**
 * @param tokens - Token count.
 * @returns The count in K or M, the units models are described in, in every language.
 */
export function tokenAmount(tokens: number): string {
  const count = Math.max(0, Math.round(tokens));
  if (count < 1_000) return String(count);
  return count < 999_500 ? `${Math.round(count / 1_000)}K` : `${Math.round(count / 100_000) / 10}M`;
}

/**
 * @param ms - Elapsed milliseconds.
 * @param locale - Product language.
 * @returns Whole seconds or minutes, or nothing for work too short to be worth timing.
 */
export function elapsedTime(ms: number, locale: "zh-CN" | "en"): string {
  const seconds = Math.floor(ms / 1_000);
  if (seconds < 1) return "";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (locale === "zh-CN") return minutes ? `${minutes} 分${rest ? ` ${rest} 秒` : "钟"}` : `${rest} 秒`;
  return minutes ? `${minutes}m${rest ? ` ${rest}s` : ""}` : `${rest}s`;
}
