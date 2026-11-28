import type { EditorUIBorderWidthInput } from "./types";

/** @param value - Public InputNumber draft. @returns Whether it can be committed as supported points. */
export function isValidEditorUIBorderWidth(value: string): boolean {
  const number = Number(value);
  return value.trim() !== "" && Number.isFinite(number) && number >= 0.25 && number <= 12;
}

/**
 * Coalesces input intent, never selection/render subscriptions or UI updates.
 * @param readTarget - Current exact selection signature, or null when stale.
 * @param commit - Guarded canonical field commit at the execution boundary.
 * @returns Component-owned input batch; teardown must call cancel.
 */
export function createEditorUIBorderWidthInput(readTarget: () => string | null, commit: (value: number) => Promise<boolean>): EditorUIBorderWidthInput {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: { value: number; target: string } | null = null;
  /** Cancels both the scheduled callback and its retained input intent. */
  function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
    pending = null;
  }
  /** @returns Completion after the single still-current input intent is committed. */
  async function flush(): Promise<void> {
    const batch = pending;
    cancel();
    if (batch && batch.target === readTarget()) await commit(batch.value);
  }
  /** @param value - Latest immediately displayed numeric draft. */
  function schedule(value: string): void {
    cancel();
    const target = readTarget();
    if (!target || !isValidEditorUIBorderWidth(value)) return;
    pending = { value: Number(value), target };
    timer = setTimeout(() => { void flush(); }, 300);
  }
  return { schedule, flush, cancel };
}
