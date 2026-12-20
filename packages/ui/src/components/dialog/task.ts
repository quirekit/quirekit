/**
 * Own one editor task from lazy import through dismissal, including aborts before the first frame.
 * @param options - Host document and the lifetime of its mapped editing target.
 * @param load - Resolve the adapter without mounting into the opening pointer gesture.
 * @returns Idempotent close handle, available before the import completes.
 */
export function mountQuireDialogTask(
  options: {
    /** Realm that owns the modal and its animation frame. */ readonly ownerDocument: Document;
    /** Parent editing session. */ readonly signal?: AbortSignal | undefined;
    /** Return this task's target and optional focus to the host. */ readonly release: () => void;
  },
  load: (close: () => void) => Promise<{
    /** Attach the adapter to the isolated host. */ mount: (host: HTMLElement) => unknown;
    /** Detach all rendered surfaces. */ unmount: () => void;
  }>
) {
  const { ownerDocument, signal } = options;
  const view = ownerDocument.defaultView;
  const host = ownerDocument.createElement("div");
  let closed = false;
  let frame: number | undefined;
  let dispose: (() => void) | undefined;

  /** Release in reverse order even if the adapter failed partway through mounting. */
  function close(): void {
    if (closed) return;
    closed = true;
    signal?.removeEventListener("abort", close);
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    try { dispose?.(); }
    finally { host.remove(); options.release(); }
  }
  /** @param error - Lazy import or synchronous mount failure from the original realm. */
  function fail(error: unknown): void {
    if (closed) return;
    try { close(); }
    finally { view?.reportError?.(error); }
  }
  if (!view || signal?.aborted) { close(); return { close }; }
  signal?.addEventListener("abort", close, { once: true });
  let loading: ReturnType<typeof load>;
  try { loading = load(close); }
  catch (error) { fail(error); return { close }; }
  void loading.then(app => {
    if (closed) return;
    // A menu opens on pointerup. Its subsequent click must never hit the new close button.
    frame = view.requestAnimationFrame(() => {
      frame = undefined;
      if (closed) return;
      try {
        ownerDocument.body.append(host);
        dispose = () => app.unmount();
        app.mount(host);
      } catch (error) { fail(error); }
    });
  }).catch(fail);
  return { close };
}
