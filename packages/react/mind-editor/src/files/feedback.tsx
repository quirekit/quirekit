import { useEffect, useMemo } from "react";
import { QuireButton, QuireCollapsible, QuireDialogContent, QuireDialogRoot, QuireToaster, createQuireKitToaster } from "@quirekit/ui-react";
import { mindEditorImportFeedback } from "@quirekit/mind-editor/controls";
import type { MindFeedbackProps, MindReportProps } from "./types";

/** @param props - A failed command or completed conversion. @returns Feedback preserving the active draft. */
export function MindFeedback({t,message,title,close,finalFocusEl,dismissLabel,children}: MindFeedbackProps) {
  return <QuireDialogRoot open={!!message} role="alertdialog" closeOnInteractOutside={false} finalFocusEl={finalFocusEl}
    onOpenChange={open => { if (!open) close(); }}>
    <QuireDialogContent title={title} size={children ? "medium" : "mini"} {...!children && {height:"auto"}}
      footer={<QuireButton size="sm" color="primary" variant="solid" onClick={close}>{dismissLabel ?? t("dismiss")}</QuireButton>}>
      <div className="qk-mind-editor__feedback-body qk-layout-break"><p>{message}</p>{children}</div>
    </QuireDialogContent>
  </QuireDialogRoot>;
}

/** @param props - Last successful conversion. @returns A brief undo hint or accessible warning with details. */
export function MindReport({t,report,close,finalFocusEl}: MindReportProps) {
  const toaster = useMemo(() => createQuireKitToaster({placement:"bottom-end",duration:3000,max:1}),[]);
  const feedback = useMemo(() => mindEditorImportFeedback(report,t),[report,t]);
  useEffect(() => {
    if (feedback.success) toaster.success(feedback.success);
    return () => { toaster.remove(); };
  },[toaster,feedback]);
  return <>
    <QuireToaster toaster={toaster}/>
    <MindFeedback t={t} title={feedback.title} message={feedback.message} close={close} dismissLabel={t("backEditor")} finalFocusEl={finalFocusEl}>
      {report && !!feedback.differences.length && <>
        <p>{report.name}</p>
        <QuireCollapsible className="qk-mind-editor__file-differences" title={t("conversionDetails")}
          variant="plain" triggerVariant="text" indicatorPlacement="inline">
          <p>{feedback.help}</p>
          <ul>{feedback.differences.map((item,index) => <li key={index}><code>{item.path}</code><br/>{item.label}<br/><small>{item.message}</small></li>)}</ul>
          {feedback.truncated && <p>{t("firstDifferences")}</p>}
        </QuireCollapsible>
      </>}
    </MindFeedback>
  </>;
}
