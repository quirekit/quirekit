import { Fragment, useMemo, useSyncExternalStore } from "react";
import { chatComparisonView, createChatResult, type AiChatComparison, type AiChatOutcome } from "@quirekit/ai-chat/session";
import { QuireButton, QuireDialogContent, QuireDialogRoot, QuireDiffViewer, QuireSpace, QuireTypography } from "@quirekit/ui-react";
import type { ChatToolScope } from "../tools/types";

/** @param props - Preview explicitly requested by the reader. @returns Text or image comparison with location controls. */
function Comparison({ card, comparison, locale, index, blocked }: {
  card: ReturnType<typeof createChatResult>; comparison: AiChatComparison; locale: ChatToolScope["locale"]; index: number; blocked: boolean;
}) {
  const { text, count } = card;
  const view = useMemo(() => chatComparisonView(comparison, locale), [comparison, locale]);
  return <QuireDialogRoot open onOpenChange={open => { if (!open) card.close(); }}>
    <QuireDialogContent title={text.compare} description={comparison.label} footer={<>
      {count > 1 && <>
        <QuireButton size="sm" variant="ghost" disabled={blocked || !index} onClick={() => void card.compare(index - 1)}>{text.previous}</QuireButton>
        <QuireTypography variant="helper" aria-live="polite">{index + 1} / {count}</QuireTypography>
        <QuireButton size="sm" variant="ghost" disabled={blocked || index + 1 >= count} onClick={() => void card.compare(index + 1)}>{text.next}</QuireButton>
      </>}
      <QuireButton size="sm" onClick={card.close}>{text.close}</QuireButton>
    </>}>
      {comparison.kind === "text" ? <QuireDiffViewer patch={view.patch} label={comparison.label} maxHeight={320}/>
        : <div className="qk-ai-chat__compare" tabIndex={0}>
          {view.sides.map(side => <Fragment key={side.label}>
            <QuireTypography variant="control">{side.label}</QuireTypography>
            {side.src ? <img src={side.src} alt={side.label}/> : <QuireTypography variant="helper">{side.missing}</QuireTypography>}
          </Fragment>)}
        </div>}
    </QuireDialogContent>
  </QuireDialogRoot>;
}

/** @param props - Outcome and current session. @returns Document actions scoped to a live checkpoint. */
export function DocumentResult({ result, state, locale, controller, draft, located }: ChatToolScope & {
  result: AiChatOutcome; draft: (prompt: string) => void; located: () => void;
}) {
  const card = useMemo(() => createChatResult(controller, result, locale), [controller, result, locale]);
  const current = useSyncExternalStore(card.subscribe, card.getSnapshot, card.getSnapshot);
  const { designs, text } = card;
  const { chosen, notice, comparison, index, confirming } = current;
  const { blocked, joint } = card.actions(state, current);
  return <section className="qk-ai-chat__result" data-ai-document-result="">
    <QuireTypography variant="control">{result.title}</QuireTypography>
    {result.detail && <QuireTypography variant="helper">{result.detail}</QuireTypography>}
    {designs.length > 0 && !chosen && <>
      {designs.map((choice, i) => <article key={i} className="qk-ai-chat__design" data-ai-design="">
        <div className="qk-ai-chat__samples" tabIndex={0}>
          {choice.samples.map((sample, j) => <img key={j} src={sample} alt={choice.label + " · " + (j + 1)} loading="lazy"/>)}
        </div>
        <QuireSpace justify="between" block>
          <QuireTypography variant="control">{choice.label}</QuireTypography>
          <QuireButton disabled={blocked} size="xs" variant="soft" color="primary" onClick={() => {
            const prompt = card.choose(choice);
            if (prompt !== undefined) draft(prompt);
          }}>{text.apply}</QuireButton>
        </QuireSpace>
      </article>)}
      {result.moreDesigns && <QuireButton disabled={blocked} size="xs" variant="text"
        onClick={() => { if (result.moreDesigns) draft(result.moreDesigns); }}>{text.more}</QuireButton>}
    </>}
    {chosen && <QuireTypography variant="helper">{text.applied} · {chosen}</QuireTypography>}
    <QuireSpace gap="inlineTight" block>
      {result.show && <QuireButton size="xs" variant="soft" onClick={() => { if (card.show()) located(); }}>{text.show}</QuireButton>}
      {result.compare && !chosen && <QuireButton size="xs" variant="soft" disabled={blocked} onClick={() => void card.compare()}>{text.compare}</QuireButton>}
      {!result.designs && <QuireButton size="xs" variant="text" disabled={blocked} onClick={() => draft(text.draft)}>{text.revise}</QuireButton>}
      {result.download && <QuireButton size="xs" variant="soft" disabled={blocked} onClick={() => void card.download()}>{result.deliveryLabel ?? text.download}</QuireButton>}
      {result.restore && !chosen && <QuireButton size="xs" variant="ghost" disabled={blocked} data-ai-restore="" onClick={() => card.confirm(true)}>{text.restore}</QuireButton>}
    </QuireSpace>
    {notice && <QuireTypography role="status" variant="helper">{notice}</QuireTypography>}
    {comparison && <Comparison card={card} comparison={comparison} locale={locale} index={index} blocked={blocked}/>}
    <QuireDialogRoot open={confirming} onOpenChange={card.confirm}>
      <QuireDialogContent title={text.confirm} description={text.warning} footer={<>
        <QuireButton size="sm" variant="ghost" onClick={() => card.confirm(false)}>{text.cancel}</QuireButton>
        <QuireButton size="sm" disabled={blocked} variant="soft" data-ai-restore-document="" onClick={() => void card.restore(false)}>{text.document}</QuireButton>
        {joint && <QuireButton size="sm" disabled={blocked} data-ai-restore-both="" onClick={() => void card.restore(true)}>{text.both}</QuireButton>}
      </>}/>
    </QuireDialogRoot>
  </section>;
}
