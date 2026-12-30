import { inject, provide, type InjectionKey } from "vue";

const retainRoot: InjectionKey<() => void> = Symbol("QuireMenuRetainRoot");

/**
 * Ignore the duplicate root close that some menu runtimes emit after a child consumes Escape.
 * @returns Whether the root should accept this transition.
 */
export function provideMenuDismissal(): () => boolean {
  let consumed = false;
  provide(retainRoot, () => {
    consumed = true;
    // The menu machine queues the root close one microtask later. Release right after it, before the next keydown.
    queueMicrotask(() => queueMicrotask(() => { consumed = false; }));
  });
  return () => !consumed;
}

/** @returns A notification scoped to the closest root menu, including across portals. */
export function useMenuDismissal(): (() => void) | undefined {
  return inject(retainRoot, undefined);
}
