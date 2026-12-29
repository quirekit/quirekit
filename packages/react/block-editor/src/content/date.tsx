import { useLayoutEffect, useRef, useState } from "react";
import type { Editor } from "@quirekit/core-react";
import { bindInlineCalendar, inlineDateAnchorStyle, measureInlineDate, validInlineDate,
  type InlineContentRequest } from "@quirekit/block-editor/controls";
import { EditorUIAnchoredOverlay } from "@quirekit/editor-ui-react";
import { QuireCalendar, QuirePopoverRoot, QuirePopoverAnchor, QuirePopoverContent } from "@quirekit/ui-react";
import type { BlockToolFrame } from "../toolbar/types";
import { useBlockCopy } from "../workspace/copy";

/** @param props - Existing inline date and its exact edit range. @returns An anchored single-day picker. */
export function BlockDatePopup({editor,frame,request,error,select,close}: {
  editor: Editor; frame: BlockToolFrame; request: InlineContentRequest; error: string;
  select: (value: string) => void; close: (focus: boolean) => void;
}) {
  const t = useBlockCopy();
  const surface = useRef<HTMLDivElement>(null);
  const [anchor,setAnchor] = useState<ReturnType<typeof measureInlineDate>>(null);
  const dismiss = useRef(close);
  useLayoutEffect(() => { dismiss.current = close; });
  useLayoutEffect(() => bindInlineCalendar(editor,request,() => surface.current,setAnchor,() => dismiss.current(false)), [editor,request]);
  /** @param open - An outside dismissal keeps the newly focused target. */
  function change(open: boolean) { if (!open) close(false); }
  const label = t("修改日期");
  return <EditorUIAnchoredOverlay show unconstrained label={label} anchor={anchor}
    documentHost={frame.documentHost} viewport={frame.viewport} onOpenChange={change}>
    <QuirePopoverRoot open autoFocus={false} restoreFocus={false} placement="bottom-start" onOpenChange={change}
      onEscapeKeyDown={event => {
        if (event.isComposing || event.defaultPrevented) return;
        event.preventDefault(); event.stopPropagation(); close(true);
      }}>
      <QuirePopoverAnchor><span aria-hidden="true" style={inlineDateAnchorStyle(anchor)}/></QuirePopoverAnchor>
      <QuirePopoverContent portalTarget={frame.documentHost} showArrow={false} padding="none" border="subtle"
        aria-label={label} className="qk-date-picker__panel qk-date-picker__panel--comfortable">
        <div ref={surface}>
          <QuireCalendar label={t("日期")} value={validInlineDate(request.value) ? request.value : null}
            min="0001-01-01" max="9999-12-31" onValueChange={value => { if (typeof value === "string") select(value); }}
            footer={error ? <p role="alert">{error}</p> : null}/>
        </div>
      </QuirePopoverContent>
    </QuirePopoverRoot>
  </EditorUIAnchoredOverlay>;
}
