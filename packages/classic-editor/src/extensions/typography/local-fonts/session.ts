import { collectLocalFamilies } from "./families";
import type { LocalCatalog, LocalFace } from "./types";

/** @param phase - Current access state. @returns A snapshot that exposes no local names. */
function empty(phase: LocalCatalog["phase"]): LocalCatalog {
  return { phase, families: [], names: new Map() };
}

export const hiddenClassicFontCatalog = empty("unsupported");
const sessions = new WeakMap<Document, ReturnType<typeof createSession>>();

/**
 * Shares one permission observer and enumeration between open and future pickers in a page.
 * @param owner - Browser document containing the Classic mount.
 * @returns Reference-counted reader that never requests permission just by mounting.
 */
function createSession(owner: Document) {
  const view = owner.defaultView as (Window & {
    queryLocalFonts?: () => Promise<readonly LocalFace[]>;
  }) | null;
  const query = view?.isSecureContext && typeof view.queryLocalFonts === "function"
    ? view.queryLocalFonts.bind(view) : undefined;
  let catalog = hiddenClassicFontCatalog;
  const listeners = new Set<(value: LocalCatalog) => void>();
  /** @param value - Latest catalog or permission state to publish to the mounted pickers. */
  function publish(value: LocalCatalog): void {
    catalog = value;
    for (const changed of listeners) changed(value);
  }
  let permission: PermissionStatus | undefined;
  let generation = 0;
  let disposed = false;
  let started = false;

  /** @returns Completion of a granted or explicitly requested read. */
  async function request(): Promise<void> {
    if (!query || disposed || permission?.state === "denied"
      || catalog.phase === "loading" || catalog.phase === "ready") return;
    const token = ++generation;
    publish(empty("loading"));
    try {
      const faces = await query();
      if (token === generation) publish(faces.length ? collectLocalFamilies(faces) : empty("error"));
    } catch (error) {
      if (token !== generation) return;
      const denied = (error as DOMException | null)?.name === "NotAllowedError" && permission?.state !== "prompt";
      publish(empty(denied ? "denied" : "error"));
    }
  }

  /** Invalidates both the catalog and any pending permission result on revocation. */
  function synchronize(): void {
    if (permission?.state === "granted") {
      void request();
    } else {
      ++generation;
      publish(empty(permission?.state === "denied" ? "denied" : "prompt"));
    }
  }

  /** @returns Completion of the passive permission check on first open. */
  async function start(): Promise<void> {
    if (started || !query || !view || disposed) return;
    started = true;
    try {
      const status = await view.navigator.permissions.query({ name: "local-fonts" as PermissionName });
      if (disposed) return;
      permission = status;
      status.addEventListener("change", synchronize);
      synchronize();
    } catch {
      // Some browsers implement enumeration before Permissions API support.
      if (!disposed) publish(empty("prompt"));
    }
  }

  /** Stops observing the site when its last font control disappears. */
  function destroy(): void {
    disposed = true;
    ++generation;
    permission?.removeEventListener("change", synchronize);
    catalog = hiddenClassicFontCatalog;
    sessions.delete(owner);
  }

  return { read: () => catalog, start, request, destroy, listeners };
}

/**
 * @param owner - Browser document containing a font picker.
 * @param changed - Receives the current device catalog and permission updates.
 * @returns A lease with a passive first-open check, a user-requested read, and disposal.
 */
export function observeClassicLocalFonts(owner: Document, changed: (catalog: LocalCatalog) => void) {
  const session = sessions.get(owner) ?? createSession(owner);
  sessions.set(owner, session);
  const listener = (value: LocalCatalog) => changed(value);
  session.listeners.add(listener);
  changed(session.read());
  return {
    start: session.start,
    request: session.request,
    /** Remove the permission listener once the last picker in this document closes. */
    dispose() {
      if (session.listeners.delete(listener) && session.listeners.size === 0) session.destroy();
    }
  };
}
