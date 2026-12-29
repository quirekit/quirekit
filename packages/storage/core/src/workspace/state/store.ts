import type { StorageBindings, StorageFieldValue } from "./types.js";

/**
 * Each mounted picker owns one store. External-store subscribers see the same
 * snapshot until a field changes. File contents and credentials stay outside it.
 * @returns Observable bindings for a plain browser or a subscribing view.
 */
export function createStorageState() {
  const listeners = new Set<() => void>();
  let version = 0;
  /** @returns An initially empty field. */
  function field<T>(): StorageFieldValue<T | undefined>;
  /** @param initial - Starting value. @returns An initialized field. */
  function field<T>(initial: T): StorageFieldValue<T>;
  /** @param initial - Optional starting value. @returns An observable field. */
  function field<T>(initial?: T): StorageFieldValue<T | undefined> {
    let current = initial;
    return {
      get value() { return current; },
      set value(next) {
        if (Object.is(current, next)) return;
        current = next;
        version++;
        for (const listener of listeners) listener();
      }
    };
  }
  const bindings: StorageBindings = {
    field,
    form: field,
    derive: read => ({get value() {return read();}})
  };
  return {
    ...bindings,
    /** @returns Current version of the session. */
    snapshot: () => version,
    /** @param listener - View invalidation. @returns Subscriber cleanup. */
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    }
  };
}
