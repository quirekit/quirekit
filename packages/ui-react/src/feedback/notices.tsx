import { connectModalNotices } from "@quirekit/ui/shared";
import { createContext, useContext, useEffect, useRef } from "react";
import type { QuireKitPersistentElement } from "@quirekit/ui/shared";

/** Elements the host keeps usable while the surrounding modal is open. */
export const PersistentElements = createContext<readonly QuireKitPersistentElement[]>([]);

/** @returns The marker that keeps notices reachable from the open modal around it. */
export function ModalNotices() {
  const persistent = useContext(PersistentElements);
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => connectModalNotices(marker.current!, persistent), []);
  return <span ref={marker} hidden />;
}
