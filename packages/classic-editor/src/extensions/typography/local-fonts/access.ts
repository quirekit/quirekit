import { computed, nextTick, shallowRef, watch, type Ref } from "vue";
import { collectLocalFamilies } from "./families";
import type { LocalCatalog, LocalFace } from "./types";

/** @param phase - Current access state. @returns A snapshot that exposes no local names. */
function empty(phase: LocalCatalog["phase"]): LocalCatalog {
  return { phase, families: [], names: new Map() };
}

const hidden = empty("unsupported");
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
  const catalog = shallowRef<LocalCatalog>(hidden);
  let permission: PermissionStatus | undefined;
  let generation = 0;
  let disposed = false;
  let started = false;

  /** @returns Completion of a granted or explicitly requested read. */
  async function request(): Promise<void> {
    if (!query || disposed || permission?.state === "denied"
      || catalog.value.phase === "loading" || catalog.value.phase === "ready") return;
    const token = ++generation;
    catalog.value = empty("loading");
    try {
      const faces = await query();
      if (token === generation) catalog.value = faces.length ? collectLocalFamilies(faces) : empty("error");
    } catch (error) {
      if (token !== generation) return;
      const denied = (error as DOMException | null)?.name === "NotAllowedError" && permission?.state !== "prompt";
      catalog.value = empty(denied ? "denied" : "error");
    }
  }

  /** Invalidates both the catalog and any pending permission result on revocation. */
  function synchronize(): void {
    if (permission?.state === "granted") {
      void request();
    } else {
      ++generation;
      catalog.value = empty(permission?.state === "denied" ? "denied" : "prompt");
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
      if (!disposed) catalog.value = empty("prompt");
    }
  }

  /** Stops observing the site when its last font control disappears. */
  function destroy(): void {
    disposed = true;
    ++generation;
    permission?.removeEventListener("change", synchronize);
    catalog.value = hidden;
    sessions.delete(owner);
  }

  return { catalog, start, request, destroy, users: 0 };
}

/**
 * Defers permission checks to the first open and keeps the full catalog out of collapsed fields.
 * @param owner - Current Classic document, including iframe mounts.
 * @param open - Whether any corresponding font list is visible.
 * @returns Visible catalog and explicit permission action.
 */
export function useLocalFonts(owner: () => Document, open: Readonly<Ref<boolean>>) {
  const session = shallowRef<ReturnType<typeof createSession>>();
  watch(owner, (document, _old, cleanup) => {
    const current = sessions.get(document) ?? createSession(document);
    sessions.set(document, current);
    current.users++;
    session.value = current;
    cleanup(() => {
      session.value = undefined;
      if (--current.users === 0) current.destroy();
    });
  }, { immediate: true });
  const localFirst = shallowRef(false);
  watch([open, session], () => {
    if (open.value) void session.value?.start();
    else localFirst.value = false;
  }, { immediate: true });
  const catalog = computed(() => open.value ? session.value?.catalog.value ?? hidden : hidden);

  /**
   * Permission is a picker action, not a formatting selection. Restore the same
   * popup after the combobox closes it, never when a late browser result arrives.
   * @param expanded - Visibility owned by the field that received the activation.
   */
  function request(expanded?: Ref<boolean>): void {
    const active = session.value;
    if (!active) return;
    void active.request();
    if (expanded) void nextTick(() => {
      if (session.value !== active) return;
      localFirst.value = true;
      expanded.value = true;
    });
  }
  return { catalog, request, localFirst };
}
