import { dataViewMessages } from "@quirekit/data-view-editor/controls";
import { EditorWorkspaceDialog, useEditorTask } from "@quirekit/editor-ui-react";
import { QuireIconProvider, quireIconRegistry, QuireThemeProvider, QuireLocaleProvider, useQuireKitLocale } from "@quirekit/ui-react";
import { DataViewWorkspace } from "./workspace";
import type { DataViewDialogProps } from "./types";

/** @param props - Draft owner and optional provider. @returns Multi-view data edits grouped into one host write. */
export function DataViewDialog({request,onClose,theme,ownerDocument,locale,...rest}: DataViewDialogProps) {
  const {busy,run,error} = useEditorTask(request);
  const inherited = useQuireKitLocale();
  const language = locale ?? inherited;
  const t = dataViewMessages(language.startsWith("en"));
  /** Return focus to the source document. */
  function close() { request.release(); onClose(); }
  const workspace = <QuireThemeProvider theme={theme} surface={false}><QuireIconProvider registry={quireIconRegistry}>
    <EditorWorkspaceDialog show size="max" themeRoot={ownerDocument?.body} className="data-view-dialog" title={t.dataView} onClose={close} busy={busy} error={error}>
      <DataViewWorkspace {...rest} value={request.value} busy={busy} onCancel={close} onApply={draft => run(async signal => {
        if (rest.readOnly) return;
        const result = await request.commit(draft);
        signal.throwIfAborted();
        if (!result.accepted) throw new Error(result.message ?? t.documentChanged);
        close();
      })}/>
    </EditorWorkspaceDialog>
  </QuireIconProvider></QuireThemeProvider>;
  return locale && locale !== inherited ? <QuireLocaleProvider locale={locale}>{workspace}</QuireLocaleProvider> : workspace;
}
