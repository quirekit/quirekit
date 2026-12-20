import { useCallback, useState } from "react";

/**
 * A defined external value owns the UI. A request may be rejected by the host.
 * @param value - Controlled state, or undefined for internal state.
 * @param defaultValue - Initial internal state.
 * @param onChange - Notified when the control requests a change.
 * @returns Current state and a request callback.
 */
export function useControllable<T>(value: T | undefined, defaultValue: T, onChange?: ((next: T) => void) | undefined) {
  const [local, setLocal] = useState<T>(() => defaultValue);
  const controlled = value !== undefined;
  const change = useCallback((next: T) => {
    if (!controlled) setLocal(() => next);
    onChange?.(next);
  }, [controlled, onChange]);
  return [controlled ? value : local, change] as const;
}
