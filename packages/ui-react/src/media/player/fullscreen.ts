import { useEffect, useState } from "react";

/**
 * @param root - Player container including any portalled controls.
 * @returns Availability, observed fullscreen state and an explicit toggle.
 */
export function useFullscreen(root: HTMLDivElement | null) {
  const [active, setActive] = useState(false);
  const [failed, setFailed] = useState(false);
  const available = !!root?.ownerDocument.fullscreenEnabled && typeof root.requestFullscreen === "function";
  useEffect(() => {
    if (!root) return;
    const doc = root.ownerDocument;
    /** Follow native changes including Escape and other fullscreen owners. */
    function sync(): void { setActive(doc.fullscreenElement === root); }
    sync();
    doc.addEventListener("fullscreenchange", sync);
    return () => {
      doc.removeEventListener("fullscreenchange", sync);
      if (doc.fullscreenElement === root) void doc.exitFullscreen().catch(() => {});
    };
  }, [root]);

  /** @returns Completion of the request, retaining failure for localized feedback. */
  async function toggle() {
    if (!root || !available) return;
    setFailed(false);
    const doc = root.ownerDocument;
    try {
      if (doc.fullscreenElement === root) await doc.exitFullscreen();
      else await root.requestFullscreen();
    } catch {
      setFailed(true);
    }
    setActive(doc.fullscreenElement === root);
  }
  return { available, active, failed, toggle };
}
