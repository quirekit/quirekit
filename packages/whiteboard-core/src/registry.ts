import { field, hook, resolveOptions } from "@quirekit/extension-authoring";
import type { AnyExtension, BoardEvents, Contributions, Listener, Registry } from "./types";

const keys = [
  "addCommands",
  "addTasks",
  "addBrushes",
  "addInkRenderers",
  "addServices",
  "addTools",
  "addElements",
  "addToolbarItems",
  "addContextMenuItems",
  "addKeyboardShortcuts",
  "addImporters",
  "addExporters",
  "addOverlays",
  "addWritingAreas",
  "addPanels"
] as const;
type Stores = { [K in keyof Contributions]: Map<string, Contributions[K]> };

/** @param extension - A reusable declaration. @param signal - Per workspace lifetime.
 * @returns Bound callbacks with independent options and storage. */
function bind(extension: AnyExtension, signal: AbortSignal) {
  const { name, layer } = extension;
  const options = resolveOptions(layer, { name });
  const storage = hook(layer, "addStorage", { name, options })?.() ?? {};
  const context = { name, options, storage, signal };
  return {
    dependencies: (field(layer, "requires") ?? []) as readonly string[],
    children: () => (hook(layer, "addExtensions", context)?.() ?? []) as readonly AnyExtension[],
    start: hook(layer, "onCreate", context),
    stop: hook(layer, "onDestroy", context),
    /** @param subscribe - Internal event registration with automatic lifetime cleanup. */
    subscribe(subscribe: Registry["on"]) {
      for (const event of ["transaction", "selectionUpdate", "toolUpdate", "viewportUpdate", "strokeStart", "strokeEnd"] as const) {
        const listener = hook(layer, "on" + event[0]!.toUpperCase() + event.slice(1), context);
        if (listener) subscribe(event, listener as Listener<typeof event>);
      }
    },
    /** @param key - Contribution family. @param target - Per-installation table. */
    register<K extends keyof Contributions>(key: K, target: Map<string, Contributions[K]>) {
      const entries = hook(layer, key, context)?.() as Record<string, Contributions[K]> | undefined;
      if (!entries) return;
      for (const [id, value] of Object.entries(entries)) {
        if (!id.trim() || id in Object.prototype || id === "then" || id === "run")
          throw new Error("invalid extension key: " + id);
        if (target.has(id)) throw new Error("duplicate " + key + ": " + id);
        target.set(id, value);
      }
    }
  };
}

/** @param extensions - Explicit definitions or a default preset.
 * @returns Resolved, isolated registration tables. Start after host setup and always destroy on teardown. */
export function installExtensions(extensions: readonly AnyExtension[]): Registry {
  const lifetime = new AbortController();
  const instances = new Map<string, ReturnType<typeof bind>>();
  const tables = Object.fromEntries(keys.map((k) => [k, new Map()])) as Stores;
  const names = new Set<string>(),
    visiting = new Set<string>();
  const listeners = new Map<keyof BoardEvents, Set<Listener<never>>>();
  const cleanups: Array<() => unknown> = [];
  let started = false;
  /** @param extension - Next preset or leaf. Reserve before expanding so recursive presets terminate. */
  function collect(extension: AnyExtension): void {
    if (instances.has(extension.name)) throw new Error("duplicate extension: " + extension.name);
    const instance = bind(extension, lifetime.signal);
    instances.set(extension.name, instance);
    for (const child of instance.children()) collect(child);
  }
  /** @param name - Resolve required entries once in stable dependency order before public callbacks run. */
  function visit(name: string): void {
    if (names.has(name)) return;
    const instance = instances.get(name);
    if (!instance) throw new Error("missing extension: " + name);
    if (visiting.has(name)) throw new Error("dependency cycle: " + name);
    visiting.add(name);
    for (const dependency of instance.dependencies) visit(dependency);
    visiting.delete(name);
    names.add(name);
    for (const key of keys) instance.register(key, tables[key]);
    instance.subscribe(on);
  }
  /** @param event - Event kind. @param fn - Subscriber. @returns Idempotent unsubscribe. */
  function on<K extends keyof BoardEvents>(event: K, fn: Listener<K>): () => void {
    if (lifetime.signal.aborted) throw new Error("destroyed");
    const bucket = listeners.get(event) ?? new Set<Listener<never>>();
    listeners.set(event, bucket);
    bucket.add(fn);
    return () => {
      bucket.delete(fn);
    };
  }
  /** @param event - Committed update. @param value - Immutable notification payload. */
  function emit<K extends keyof BoardEvents>(event: K, value: BoardEvents[K]): void {
    const bucket = listeners.get(event);
    if (!bucket?.size) return;
    for (const notify of [...bucket]) {
      try {
        (notify as Listener<K>)(value);
      } catch (error) {
        console.error(error);
      }
    }
  }
  /** Aborting first prevents reentrant work during teardown. */
  function destroy(): void {
    if (lifetime.signal.aborted) return;
    lifetime.abort();
    if (started) emit("destroy", undefined);
    listeners.clear();
    for (const cleanup of cleanups.reverse()) {
      try {
        cleanup();
      } catch (error) {
        console.error(error);
      }
    }
    cleanups.length = 0;
  }
  try {
    for (const extension of extensions) collect(extension);
    for (const name of instances.keys()) visit(name);
    // Snapshot scene geometry before the first gesture. A caller editing its options cannot move a live boundary.
    for (const [id, area] of tables.addWritingAreas) {
      const { x, y, width, height } = area;
      if (![x, y, width, height, x + width, y + height].every(Number.isFinite) || x + width <= x || y + height <= y)
        throw new RangeError("Invalid writing area: " + id);
      tables.addWritingAreas.set(id, Object.freeze({ x, y, width, height }));
    }
  } catch (error) {
    destroy();
    throw error;
  }
  return {
    ...tables,
    names,
    signal: lifetime.signal,
    on,
    emit,
    destroy,
    listens: (event) => !!listeners.get(event)?.size,
    start() {
      if (lifetime.signal.aborted) throw new Error("destroyed");
      if (started) return;
      started = true;
      try {
        for (const name of names) {
          const instance = instances.get(name)!;
          if (instance.stop) cleanups.push(instance.stop);
          instance.start?.();
        }
      } catch (error) {
        destroy();
        throw error;
      }
    }
  };
}
