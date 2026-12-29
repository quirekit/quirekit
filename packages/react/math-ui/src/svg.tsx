import { useEffect, useRef, useState } from "react";
import { createMathPresentation, type MathDocument, type MathPresentation, type MathPresentationSnapshot } from "@quirekit/math";
import { acquireFormulaRenderer, type MathUiText } from "@quirekit/math-ui/controls";

/** @param props - Canonical formula and optional gallery decoration. @returns A renderer-owned, accessible preview. */
export function FormulaSvg({ document, text, tile }: { document: MathDocument; text: MathUiText; tile?: boolean }) {
  const [state, publish] = useState<MathPresentationSnapshot>({ ready: false, pending: false, layouts: 0 });
  const current = useRef<MathPresentation | undefined>(undefined);
  useEffect(() => {
    const lease = acquireFormulaRenderer(false);
    const preview = createMathPresentation({ renderer: lease.renderer, editable: false });
    current.current = preview;
    const unsubscribe = preview.subscribe(publish);
    return () => { unsubscribe(); preview.destroy(); lease.release(); };
  }, []);
  useEffect(() => { current.current?.update(document, true); }, [document]);
  const { layout, error, ready, layouts } = state;
  return <span className={tile ? "qk-math-svg qk-math-choice__preview" : "qk-math-svg"}
    data-ready={ready} data-layouts={layouts} aria-label={error ? text.messages.unrenderable : undefined} aria-hidden={tile}
    style={layout ? { width: layout.width + "em", height: layout.height + "em" } : undefined}
    dangerouslySetInnerHTML={{ __html: layout?.svg ?? "" }} />;
}
