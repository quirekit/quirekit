import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { mountInkWash, type InkWashController } from "@quirekit/inkwash";
import type { InkWashHandle, InkWashProps } from "./types";

/** @param props - Scene, camera and ambient preferences. @param ref - Camera controls. @returns A theme-aware canvas. */
export const InkWash = forwardRef<InkWashHandle, InkWashProps>(function InkWash(props, ref) {
  const { scene, frozen, orbit = "fixed", ambient = true, still = false, eye, clearing, themeAttributes } = props;
  const host = useRef<HTMLCanvasElement>(null);
  const released = useRef<HTMLCanvasElement | null>(null);
  const current = useRef<InkWashController | null>(null);
  const latest = useRef(props);
  const [generation, changed] = useState(0);
  useEffect(() => { latest.current = props; });
  useImperativeHandle(ref, () => ({ getView: () => current.current?.getView() ?? null,
    setView: value => current.current?.setView(value) }), []);
  useEffect(() => {
    const canvas = host.current;
    if (!canvas) return;
    // Strict Mode replays effects on the same node. Changing the key gives
    // the next renderer a fresh canvas after WebGL disposal, just as in Vue.
    if (released.current === canvas) {
      changed(n => n + 1);
      return;
    }
    released.current = null;
    current.current = mountInkWash(canvas, {
      scene, orbit, ambient, still, frozen: !!frozen,
      ...(themeAttributes && { themeAttributes }), ...(eye !== undefined && { eye }), ...(clearing && { clearing }),
      onReady: () => latest.current.onReady?.(), onError: error => latest.current.onError?.(error)
    }, () => changed(n => n + 1));
    return () => {
      current.current?.destroy();
      current.current = null;
      released.current = canvas;
    };
  }, [scene, orbit, still, ambient, eye, clearing, frozen, generation, themeAttributes]);
  return <canvas ref={host} key={generation} aria-hidden="true" className={["ink-wash", props.className].filter(Boolean).join(" ")} />;
});
