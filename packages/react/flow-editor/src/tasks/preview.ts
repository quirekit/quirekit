import { useEffect, useState } from "react";
import type { FlowchartDocument, FlowchartSnapshot } from "@quirekit/flowchart";
import { renderFlowPreview, flowEditorFailure } from "@quirekit/flow-editor/controls";
import { defaultTheme, type QuireKitTheme } from "@quirekit/ui-react";
import type { FlowScope } from "../workspace/types";

/** @param svg - Complete SVG source. @returns Revocable preview URL for the current image. */
export function useSvgUrl(svg: string | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!svg) { setUrl(""); return; }
    const src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    setUrl(src);
    return () => URL.revokeObjectURL(src);
  }, [svg]);
  return url;
}

/** @param source - Detached graph, never a live selection. @param locale - Display language.
 * @param theme - Paper uses the default light theme.
 * @param ids - Frozen selection when only part of the graph is requested. @returns Isolated X6 measurement and completion status. */
export function usePreview(source: FlowchartDocument | undefined, locale: string, theme: QuireKitTheme = defaultTheme, ids?: readonly string[]) {
  const [mount, setMount] = useState<HTMLDivElement | null>(null), [error, fail] = useState("");
  const [result, setResult] = useState<{ source: FlowchartDocument; snapshot: FlowchartSnapshot; ids: readonly string[] | undefined }>();
  const [attempt, restart] = useState(0);
  useEffect(() => {
    fail(""); setResult(undefined);
    if (!mount || !source) return;
    const controller = new AbortController(), { signal } = controller;
    void renderFlowPreview({ container: mount, document: source, locale, theme }, signal, ids)
      .then(snapshot => { if (!signal.aborted) setResult({ source, snapshot, ids }); })
      .catch(reason => { if (!signal.aborted) fail(flowEditorFailure(locale, reason)); });
    return () => controller.abort();
  }, [source, locale, theme, mount, ids, attempt]);
  return { setMount, retry: () => restart(n => n + 1), snapshot: result?.source === source && result?.ids === ids ? result?.snapshot : undefined, error };
}

/** @param scope - Mounted host. @returns The opening source and a cancellable operation guard. */
export function useTask(scope: FlowScope) {
  const [source, setSource] = useState<FlowchartDocument>(), [busy, setBusy] = useState(false), [error, fail] = useState("");
  const [lifetime, setLifetime] = useState<AbortController>();
  useEffect(() => {
    const lifetime = new AbortController();
    setLifetime(lifetime);
    void scope.engine!.getDocument().then(doc => { if (!lifetime.signal.aborted) setSource(doc); })
      .catch(reason => { if (!lifetime.signal.aborted) fail(flowEditorFailure(scope.locale, reason)); });
    return () => lifetime.abort();
  }, [scope.engine]);
  /** @param operation - Uses a checked signal before initiating any asynchronous download or persistence. */
  function perform(operation: (signal: AbortSignal) => Promise<unknown>): void {
    if (!lifetime || lifetime.signal.aborted || busy) return;
    setBusy(true); fail("");
    void operation(lifetime.signal).catch(reason => { if (!lifetime.signal.aborted) fail(flowEditorFailure(scope.locale, reason)); })
      .finally(() => { if (!lifetime.signal.aborted) setBusy(false); });
  }
  return { source, busy, error, perform };
}
