import { lazy, Suspense, useLayoutEffect, useState } from "react";
import { blockMathTitle, commitBlockMath, observeBlockMath, type BlockMathRequest } from "@quirekit/block-editor/controls";
import { EditorToolDialog } from "@quirekit/editor-ui-react";
import { useQuireKitLocale } from "@quirekit/ui-react";
import type { BlockEditorWorkspaceProps } from "../workspace/types";
import { useBlockCopy } from "../workspace/copy";

const Formula = lazy(() => import("@quirekit/math-ui-react").then(module => ({default:module.MathAuthoringPanel})));

/** @param props - Captured source, optional host panel and focus handoff. @returns A single visual authoring task. */
export function BlockFormula({instance:{editor},request,renderMath,close}: Pick<BlockEditorWorkspaceProps,"instance" | "renderMath"> &
  {request: BlockMathRequest; close: () => void}) {
  const locale = useQuireKitLocale(), t = useBlockCopy();
  const [surface,setSurface] = useState<HTMLDivElement | null>(null);
  const [error,setError] = useState("");
  useLayoutEffect(() => observeBlockMath(editor,request,setError),[editor,request]);
  /** @param document - Accepted visual draft. @returns True only when its original source was still current. */
  function apply(document: {latex: string}): boolean {
    if (commitBlockMath(editor,request,document.latex)) return true;
    setError("公式未保存，请检查内容或重新打开目标");
    return false;
  }
  return <EditorToolDialog show locale={locale} title={t(blockMathTitle(request))} size="large" error={t(error)}
    restoreFocus={false} onClose={close}>
    <div ref={setSurface} className="qk-block-math-dialog">
      {renderMath ? renderMath({locale,latex:request.latex,onCancel:close,onApply:doc => { if (apply(doc)) close(); }})
        : surface && <Suspense fallback={null}>
          <Formula latex={request.latex} locale={locale} autofocus popupTarget={surface} onApply={apply} onCommitted={close} onCancel={close}/>
        </Suspense>}
    </div>
  </EditorToolDialog>;
}
