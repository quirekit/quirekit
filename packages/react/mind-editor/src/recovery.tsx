import { useEffect, useMemo, useRef, useState } from "react";
import { QuireButton } from "@quirekit/ui-react";
import { EditorWorkspaceDialog, useEditorTask } from "@quirekit/editor-ui-react";
import {
  createMindEditorRecovery, downloadMindRecovery, mindEditorError, mindEditorTranslator,
  mindRecoveryPending, type MindMapRecoveryState
} from "@quirekit/mind-editor/controls";
import type { MindEditorProps } from "./types";

/** @param props - Recoverable snapshot and decision authority. @returns An explicit recovery decision. */
function Decision({ state, locale, session }: {
  state: MindMapRecoveryState; locale: string; session: ReturnType<typeof createMindEditorRecovery>;
}) {
  const { busy, error, run } = useEditorTask(state.candidate), t = mindEditorTranslator(locale);
  const conflict = state.status === "conflict";
  return <EditorWorkspaceDialog show persistent title={t(conflict ? "draftConflictTitle" : "draftRecoveryTitle")}
    size="small" height="auto" busy={busy} error={error} onClose={() => undefined}
    footer={<>
      <QuireButton size="sm" variant="ghost" disabled={busy} onClick={event => {
        if (state.candidate) downloadMindRecovery(state.candidate, event.currentTarget.ownerDocument);
      }}>{t("draftDownload")}</QuireButton>
      <QuireButton size="sm" disabled={busy} onClick={() => void run(() => session.discard())}>{t("draftDiscard")}</QuireButton>
      {!conflict && <QuireButton size="sm" variant="solid" color="primary" disabled={busy} onClick={() => void run(async () => {
        try { await session.restore(); } catch (reason) { throw new Error(mindEditorError(reason, locale)); }
      })}>{t("draftRestore")}</QuireButton>}
    </>}>
    <p>{t(conflict ? "draftConflictHelp" : "draftRecoveryHelp")}</p>
    {state.candidate && <p>{t("draftSavedAt", {time: new Date(state.candidate.updatedAt).toLocaleString(locale)})}</p>}
  </EditorWorkspaceDialog>;
}

/**
 * @param options - Immutable source and current host permissions.
 * @param report - Scoped status message.
 * @param restored - Refresh property fields after a successful restore.
 * @returns Storage coordination and UI retained for a single editor lifetime.
 */
export function useMindRecovery(options: MindEditorProps, report: (text: string) => void, restored: (panel: "details" | "annotations" | undefined) => void) {
  const current = useRef(options);
  useEffect(() => { current.current = options; });
  const [state, setState] = useState<MindMapRecoveryState>({ status: options.recovery ? "loading" : "ready" });
  const blocked = mindRecoveryPending(state);
  useEffect(() => { current.current.onRecoveryPending?.(blocked); }, [blocked]);
  const session = useMemo(() => createMindEditorRecovery(reason => {
    report(mindEditorError(reason, current.current.locale ?? "zh-CN"));
    current.current.onError?.(reason);
  }, () => !current.current.readOnly, setState, restored), [options.document]);
  return { session, blocked, modal: (locale: string) => (state.status === "recovery" || state.status === "conflict") &&
    <Decision state={state} locale={locale} session={session} /> };
}
