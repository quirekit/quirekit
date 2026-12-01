/**
 * Copies data to send to a Worker, leaving out what cannot be cloned there: functions, symbols and abort signals.
 * Tool definitions carry schemas (data, kept) and handlers (functions, dropped); call options carry the Agent's
 * callbacks and its signal, which the main thread keeps.
 * @param value - Value to copy.
 * @returns A copy holding only cloneable data.
 */
export function toCloneable(value: unknown): unknown {
  if (value === null || typeof value !== "object") return typeof value === "function" || typeof value === "symbol" ? undefined : value;
  if (typeof AbortSignal !== "undefined" && value instanceof AbortSignal) return undefined;
  // Binary data, dates and patterns clone as they are.
  if (ArrayBuffer.isView(value) || value instanceof ArrayBuffer || value instanceof Date || value instanceof RegExp) return value;
  if (Array.isArray(value)) return value.map(toCloneable);
  const copy: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    const cloned = toCloneable(item);
    if (cloned !== undefined) copy[key] = cloned;
  }
  return copy;
}
