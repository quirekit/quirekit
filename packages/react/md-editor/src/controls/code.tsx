import { useRef, useState } from "react";
import { QuireButton, QuireChoicePicker, QuireCodeBlockHeader, QuireIcon, QuireSelect } from "@quirekit/ui-react";
import { mdCodePicker, editorInput, readMdCode, type CodeBlockAttributes } from "@quirekit/md-editor/controls";
import type { ReactNodeViewComponentProps } from "@quirekit/msfe-react";
import { useMdControls } from "./context";

/** @param props - Source-bound fenced code. @returns The language control and lazy copy action. */
export function CodeHeader({ nodeView }: ReactNodeViewComponentProps<CodeBlockAttributes>) {
  const { text, mobile, locale, editor } = useMdControls();
  const [error, setError] = useState(""), [pinned, setPinned] = useState<boolean>();
  const accepted = useRef(false);
  const { items, selected, select } = mdCodePicker(editor, nodeView, locale);
  /** @param open - Preserve an open picker across a change of orientation. */
  function pin(open: boolean): void {
    setPinned(open ? mobile : undefined);
    if (open) { accepted.current = false; setError(""); }
  }
  return <QuireCodeBlockHeader getCode={() => readMdCode(editor, nodeView)} title={<>
    {(pinned ?? mobile) ? <QuireChoicePicker title={text.language} value={[selected.value]} items={items}
      presentation="bottom" disabled={nodeView.readOnly} searchable onOpenChange={pin}
      submit={request => {
        select(request.value[0], request.signal);
        accepted.current = true;
      }} finalFocusEl={() => accepted.current ? editorInput(editor) : null}
      trigger={<QuireButton aria-label={text.language} variant="ghost" disabled={nodeView.readOnly} size="sm"
        trailing={<QuireIcon name="chevronDown" />}>{selected.label}</QuireButton>} />
      : <QuireSelect label={text.language} value={selected.value} items={items} disabled={nodeView.readOnly} variant="text"
        size="xs" width="128px" contentWidth="176px" contentProps={{ lang: locale }} onOpenChange={pin}
        onValueChange={next => {
          try { select(next); setError(""); }
          catch (reason) { setError(reason instanceof Error ? reason.message : text.rejected); }
        }} />}
    {error && <span role="status" className="qk-type-helper text-qk-text-secondary">{error}</span>}
  </>} />;
}
