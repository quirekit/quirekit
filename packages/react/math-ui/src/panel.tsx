import { useLayoutEffect, useRef, useState } from "react";
import { createMathEditor, type MathEditor } from "@quirekit/math";
import { acquireFormulaRenderer, resolveMathUiText } from "@quirekit/math-ui/controls";
import { QuireLocaleProvider, QuireOverlayProvider, useQuireKitLocale } from "@quirekit/ui-react";
import type { MathAuthoringPanelProps, MathEditorViewProps } from "./types";
import { MathSurface } from "./surface";
import { FormulaSvg } from "./svg";

/** @param props - Borrowed editor or validated syntax tree. @returns An editable panel or rendered formula. */
export function MathEditorView(props: MathEditorViewProps) {
  const inherited = useQuireKitLocale();
  const locale = (props.locale ?? inherited).startsWith("en") ? "en" : "zh-CN";
  const text = resolveMathUiText(locale);
  if ("document" in props) return <div aria-label={props.label} className="qk-layout-scroll qk-scrollbars">
    <FormulaSvg document={props.document} text={text} />
  </div>;
  const content = <MathSurface {...props} text={text} />;
  return <QuireLocaleProvider locale={locale}>
    {props.popupTarget ? <QuireOverlayProvider target={props.popupTarget}>{content}</QuireOverlayProvider> : content}
  </QuireLocaleProvider>;
}

/** @param props - Initial draft and host commit. @returns An owned editor with conflict-aware source synchronization. */
export function MathAuthoringPanel({ latex, onApply, ...props }: MathAuthoringPanelProps) {
  const source = useRef(latex), apply = useRef(onApply);
  const [editor, mount] = useState<MathEditor>();
  useLayoutEffect(() => { apply.current = onApply; }, [onApply]);
  // Renderer acquisition belongs to the mounted session, including React strict-mode remounts.
  useLayoutEffect(() => {
    const lease = acquireFormulaRenderer(true);
    const instance = createMathEditor({ latex: source.current, renderer: lease.renderer, commit: async tree => (await apply.current(tree)) !== false });
    mount(instance);
    return () => { instance.destroy(); lease.release(); };
  }, []);
  useLayoutEffect(() => { editor?.syncHost(latex); }, [editor, latex]);
  return editor ? <MathEditorView editor={editor} {...props} /> : null;
}
