import { useEffect, useState } from "react";
import type { AiChatDraftSelection } from "@quirekit/ai-chat/session";
import { QuireIcon, QuireIconButton, useQuireKitLocale } from "@quirekit/ui-react";

/** @param props - Document selection source and input focus callback. @returns Just the row that follows the selection. */
export function LiveSelection({ source, focus }: { source: AiChatDraftSelection; focus: () => void }) {
  const [quote, show] = useState(() => source.read());
  useEffect(() => {
    show(source.read());
    return source.subscribe(() => show(source.read()));
  }, [source]);
  return quote && <SelectionQuote excerpt={quote.excerpt} remove={() => { source.dismiss(); focus(); }}/>;
}

/** @param props - Bounded document excerpt, removable only from the live draft. @returns A current or historical selection. */
export function SelectionQuote({excerpt, remove}:{excerpt:string; remove?:() => void}) {
  const en = useQuireKitLocale().startsWith("en");
  const label = en ? "Remove selection quote" : "移除选区引用";
  return <div className="qk-ai-selection-quote" data-removable={!!remove || undefined} role="group" aria-label={en ? "Selection quote" : "选区引用"}>
    <QuireIcon className="qk-ai-selection-quote__icon" name="textQuote" size={16}/>
    <span className="qk-ai-selection-quote__label">{en ? "Selection" : "选区"}</span>
    <span className="qk-ai-selection-quote__excerpt" title={excerpt} dir="auto">{excerpt || (en ? "Selected document content" : "所选文档内容")}</span>
    {remove && <QuireIconButton size="xs" variant="ghost" label={label} title={label} onClick={remove}>
      <QuireIcon name="close" size={12}/>
    </QuireIconButton>}
  </div>;
}
