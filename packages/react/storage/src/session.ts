import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createStorageState, type StorageBindings, type StorageWorkspace } from "@quirekit/storage/workspace";

/**
 * @param workspace - Host-owned connection registry.
 * @param key - Stable shape of a newly opened request, excluding locale, pending state and callbacks.
 * @param create - Installs the domain session with live access to host events.
 * @returns A subscribed session, after the owning effect has mounted.
 */
export function useStorageSession<Session extends { dispose: () => void; start?: () => Promise<void> }>(
  workspace: StorageWorkspace, key: string, create: (state: StorageBindings) => Session
) {
  const state = useMemo(() => createStorageState(), [workspace,key]);
  const [mounted, setMounted] = useState<{state: StorageBindings; session: Session}>();
  useSyncExternalStore(state.subscribe, state.snapshot, state.snapshot);
  useEffect(() => {
    // StrictMode rehearses mount and teardown. Each new effect needs its own request lifetime.
    const session = create(state);
    setMounted({state, session});
    void session.start?.();
    return () => session.dispose();
  }, [state]);
  return mounted?.state === state ? mounted.session : undefined;
}
