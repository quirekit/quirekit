import type { QuireKitResolvedTaskPresentation } from "./types";

const desktop = "(min-width: 768px)";
const owners = new WeakMap<Document, ReturnType<typeof createChannel>>();

/** @param query - Viewport condition inside one browsing context. @returns A single listener shared by both adapters. */
function createChannel(query: MediaQueryList) {
  const consumers = new Set<(value: QuireKitResolvedTaskPresentation) => void>();
  /** @returns Presentation for the current viewport. */
  function read(): QuireKitResolvedTaskPresentation { return query.matches ? "desktop" : "bottom"; }
  /** @returns Latest viewport decision after notifying current subscribers. */
  function publish() {
    const value = read();
    for (const update of consumers) update(value);
    return value;
  }
  query.addEventListener("change", publish);
  return { consumers, publish, read, query };
}

/**
 * @param owner - Document hosting the trigger.
 * @param update - Adapter state setter.
 * @returns Listener cleanup and a synchronous read for invocation events.
 */
export function subscribeTaskViewport(owner: Document, update: (value: QuireKitResolvedTaskPresentation) => void) {
  const win = owner.defaultView;
  if (!win?.matchMedia) return undefined;
  const channel = owners.get(owner) ?? createChannel(win.matchMedia(desktop));
  owners.set(owner, channel);
  const listener = (value: QuireKitResolvedTaskPresentation) => update(value);
  channel.consumers.add(listener);
  update(channel.read());
  return {
    refresh: channel.publish,
    release() {
      if (!channel.consumers.delete(listener) || channel.consumers.size) return;
      channel.query.removeEventListener("change", channel.publish);
      owners.delete(owner);
    }
  };
}

/** @param owner - Document hosting a surface. @returns The presentation its viewport calls for right now. */
export function readTaskViewport(owner: Document): QuireKitResolvedTaskPresentation {
  return owner.defaultView?.matchMedia?.(desktop).matches === false ? "bottom" : "desktop";
}
