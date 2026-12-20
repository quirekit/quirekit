import { createTaskRequestController } from "@quirekit/ui/shared";
import { useId, useLayoutEffect, useMemo, useSyncExternalStore } from "react";

/** @param visible - Accepted surface state. @returns Request lifetime bound to this specific opening. */
export function useTaskRequests(visible: boolean) {
  const id = useId();
  const controller = useMemo(() => createTaskRequestController(id), [id]);
  const snapshot = useSyncExternalStore(controller.subscribe, controller.snapshot, controller.snapshot);
  useLayoutEffect(() => {
    if (!visible) return;
    controller.begin();
    return controller.end;
  }, [visible, controller]);
  return { controller, submitting: !!snapshot.submission, sessionId: snapshot.sessionId };
}
