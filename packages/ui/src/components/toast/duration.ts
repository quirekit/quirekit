/** Time a notification with an action stays up, long enough to read it and reach the button. */
const ACTION_DURATION = 8000;

/** The store methods that show one notification. */
const methods = ["create", "success", "error", "info", "warning"] as const;

/** The part of a notification that decides how long it stays. */
interface TimedToast {
  /** Button shown inside the notification. */
  readonly action?: unknown;
  /** Time set by the caller, which always wins. */
  readonly duration?: number;
}

/**
 * Keeps notifications that offer an action, such as undo, on screen long enough to use it.
 * @param store - Notification store whose show methods are wrapped in place.
 * @param duration - Time the host set for every notification, which wins over the default.
 * @returns The same store.
 */
export function holdActionToasts<Store extends object>(store: Store, duration?: number): Store {
  if (duration !== undefined) return store;
  const target = store as Record<string, (options: TimedToast) => unknown>;
  for (const name of methods) {
    const show = target[name];
    if (show) target[name] = options => show(options.action && options.duration === undefined ? { ...options, duration: ACTION_DURATION } : options);
  }
  return store;
}
