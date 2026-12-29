import { activateChatPhone, watchChatSlot } from "@quirekit/ai-chat/session";
import { useQuireOverlayHost } from "@quirekit/ui-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/** @returns A stable no-op subscription for the server and first hydration render. */
const hydration = () => () => {};

/**
 * @param fullScreen - Only a host offering a close action may take over the phone viewport.
 * @returns Stable portal destination, original slot marker and the effective conversation mode.
 */
export function useChatViewport(fullScreen: boolean) {
  const anchor = useRef<HTMLSpanElement>(null);
  const panel = useRef<HTMLElement>(null);
  const { target } = useQuireOverlayHost();
  const [mount, setMount] = useState<HTMLDivElement | null>(null);
  const [{phone, shown}, update] = useState({phone:false, shown:false});
  const visible = shown && fullScreen;
  // SSR has no portal destination. Keep its inline markup through hydration.
  const inline = useSyncExternalStore(hydration, () => false, () => true);

  useLayoutEffect(() => {
    const marker = anchor.current;
    if (!marker) return;
    // Moving one portal root avoids remounting composer files and message controls on rotation.
    const root = marker.ownerDocument.createElement("div");
    root.className = "qk-ai-chat__portal";
    marker.after(root);
    setMount(root);
    const stop = watchChatSlot(marker, (compact, shown) => update({phone:compact, shown}));
    return () => { stop(); root.remove(); };
  }, []);

  useLayoutEffect(() => {
    const marker = anchor.current, surface = panel.current;
    if (!marker || !mount || !surface) return;
    if (!visible) {
      if (mount.previousSibling !== marker) marker.after(mount);
      return;
    }
    const doc = marker.ownerDocument;
    const host = typeof target === "string" ? doc.querySelector<HTMLElement>(target) ?? doc.body : target;
    host.append(mount);
    return activateChatPhone(marker, surface, host);
  }, [mount, visible, target]);
  return { anchor, panel, phone, visible, mount, inline };
}
