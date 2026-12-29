import { lazy, Suspense, useState } from "react";
import { QuireDialogRoot, QuireDialogContent } from "@quirekit/ui-react";
import { useMenuTaskReady } from "@quirekit/editor-ui-react";
import { saveMdFormula, type MdDialogIntent } from "@quirekit/md-editor/controls";
import { useMdControls } from "../controls/context";

const Panel = lazy(() => import("@quirekit/math-ui-react").then(mod => ({ default: mod.MathAuthoringPanel })));

/** @param props - Mapped equation or insertion boundary. @returns A lazy formula workspace with its own undo history. */
export function MathTask({ draft, close }: { draft:MdDialogIntent; close():void }) {
  const {editor,locale,text} = useMdControls(), ready = useMenuTaskReady();
  const [surface,mount] = useState<HTMLDivElement | null>(null), [error,setError] = useState("");
  if (!editor || !ready) return null;
  return <QuireDialogRoot open onOpenChange={open => { if (!open) close(); }}>
    <QuireDialogContent size="large" title={text[draft.kind]} errorText={error} data-qk-not-prose="">
      <div ref={mount} className="flex flex-col gap-qk-group">
        {surface && <Suspense><Panel latex={draft.body} locale={locale} popupTarget={surface} autofocus
          onApply={document => {
            const reason = saveMdFormula(editor,draft,document.latex);
            setError(reason ? text[reason] : "");
            return !reason;
          }} onCommitted={close} onCancel={close}/></Suspense>}
      </div>
    </QuireDialogContent>
  </QuireDialogRoot>;
}
