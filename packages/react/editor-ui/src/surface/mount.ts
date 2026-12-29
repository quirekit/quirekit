import { useEffect, useLayoutEffect, useRef, useState, type ForwardedRef } from "react";
import type { EditorInstance, EditorMount, EditorSurfaceProps } from "./types";

const useCommit = typeof document === "undefined" ? useEffect : useLayoutEffect;

/**
 * Own one engine per source. Pending asynchronous work never shares a DOM node with its successor.
 * @param props - Committed document and event handlers.
 * @param ref - Optional engine ref, cleared before destruction.
 * @param mount - Native product factory and error reporter scoped to one document.
 * @returns Host ref, live engine, last failure and a guarded action runner.
 */
export function useEditorSurface<Engine extends EditorInstance, Props extends EditorSurfaceProps<unknown, Engine>>(
  props: Props, ref: ForwardedRef<Engine>, mount: (scope: EditorMount<Props>, report: (reason: unknown) => void) => Engine | Promise<Engine>
) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  const active = useRef<Engine | null>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const [error, setError] = useState<Error>();
  useCommit(() => { latest.current = props; });

  /** @param reason - Failure from the active document. */
  function report(reason: unknown): void {
    setError(reason instanceof Error ? reason : new Error(String(reason)));
    latest.current.onError?.(reason);
  }

  useCommit(() => {
    const parent = host.current!;
    const container = parent.ownerDocument.createElement("div");
    container.className = "qk-editor-surface";
    parent.appendChild(container);
    const lifetime = new AbortController();
    const signal = lifetime.signal;
    setError(undefined);
    setEngine(null);
    // Defer construction until the StrictMode probe has released its mount.
    void Promise.resolve().then(async () => {
      if (signal.aborted) return;
      const instance = await mount({ container, signal, current: () => latest.current }, reason => {
        if (!signal.aborted) report(reason);
      });
      if (signal.aborted) return instance.destroy();
      active.current = instance;
      setEngine(instance);
    }).catch(reason => { if (!signal.aborted) report(reason); });
    return () => {
      const instance = active.current;
      active.current = null;
      lifetime.abort();
      container.remove();
      if (instance) void Promise.resolve().then(() => instance.destroy()).catch(reason => props.onError?.(reason));
    };
  }, [props.document]);

  useCommit(() => {
    if (!engine || active.current !== engine || !ref) return;
    if (typeof ref !== "function") {
      ref.current = engine;
      return () => { ref.current = null; };
    }
    const release: unknown = ref(engine);
    return () => { if (typeof release === "function") release(); else ref(null); };
  }, [engine, ref]);
  useEffect(() => {
    if (engine && engine === active.current) latest.current.onReady?.(engine);
  }, [engine]);

  /** @param action - Command which may finish after the document has changed. */
  function run(action: (instance: Engine) => unknown): void {
    if (!engine || active.current !== engine) return;
    setError(undefined);
    try {
      void Promise.resolve(action(engine)).catch(reason => { if (engine === active.current) report(reason); });
    } catch (reason) { report(reason); }
  }
  return { host, engine, error, run };
}
