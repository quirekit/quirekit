import { useLayoutEffect, useState, useRef, type RefObject } from "react";
import { subscribeTaskViewport, type QuireKitResolvedTaskPresentation, type QuireKitTaskPresentation } from "@quirekit/ui/shared";

/**
 * @param trigger - Owner document source for frames and embedded surfaces.
 * @param requested - Explicit presentation or viewport policy.
 * @param open - Accepted visibility, including a controlled request.
 * @returns Stable presentation until the current surface finishes its exit.
 */
export function useAdaptivePresentation(trigger: RefObject<HTMLElement | null>, requested: QuireKitTaskPresentation | undefined, open: boolean) {
  const auto = !requested || requested === "auto";
  const [candidate, update] = useState<QuireKitResolvedTaskPresentation>();
  const [locked, lock] = useState<QuireKitResolvedTaskPresentation>();
  const subscription = useRef<{ owner: Document; release: () => void } | undefined>(undefined);
  const active = useRef(open);
  const resolved = locked ?? (auto ? candidate : requested);
  useLayoutEffect(() => {
    const owner = auto ? trigger.current?.ownerDocument : undefined;
    if (owner !== subscription.current?.owner) {
      subscription.current?.release();
      subscription.current = undefined;
      const lease = owner && subscribeTaskViewport(owner, update);
      if (owner && lease) subscription.current = { owner, release: lease.release };
      else update(owner ? "desktop" : undefined);
    }
    active.current = open;
    if (open && resolved && !locked) lock(resolved);
  });
  useLayoutEffect(() => () => {
    subscription.current?.release();
    subscription.current = undefined;
  }, []);
  return { resolved, ready: !!resolved, mounted: open || !!locked, completeExit: () => { if (!active.current) lock(undefined); } };
}
