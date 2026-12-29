import { useMemo } from "react";
import { QuireButton, QuireChatConfirmation, QuireCollapsible, QuireDiffViewer, QuireSpace, QuireTypography, useQuireKitLocale } from "@quirekit/ui-react";
import { chatReviewView } from "@quirekit/ai-chat/session";
import type { AiChatDocumentReviewProps } from "../types";
import { ReviewChanges } from "./changes";

/** @param props - Live candidate, decision state and document-scoped callbacks. @returns A review whose final outcome comes from the SDK. */
export function AiChatDocumentReview({ review, outcome, diagnostics, onDecide, onLocate, onRedo, resolveImage }: AiChatDocumentReviewProps) {
  const locale = useQuireKitLocale().startsWith("en") ? "en" : "zh-CN";
  const locatable = !!onLocate;
  const view = useMemo(() => chatReviewView(review, locale, diagnostics, locatable), [review, locale, diagnostics, locatable]);
  const { preview, state } = review;
  const list = { locale, onLocate, resolveImage } as const;
  const target = view.firstLocatable;
  return <section className="qk-ai-review" data-ai-edit-preview="true" role="region" aria-label={view.label}>
    <QuireChatConfirmation requestId={preview.id} state={outcome ? "expired" : state} stateLabel={outcome?.label}
      title={view.title} description={outcome?.reason} intent="review"
      onDecide={({decision}) => { if (state === "pending" && !outcome) onDecide(preview.id, decision === "approve" ? "approved" : "rejected"); }}>
      <QuireSpace block orientation="vertical" gap="inline">
        {onRedo && (outcome?.kind === "stale" || outcome?.kind === "stopped")
          ? <div><QuireButton size="sm" variant="soft" onClick={onRedo}>{view.retry}</QuireButton></div>
          : onLocate && target && outcome?.kind === "in-document" && <div>
            <QuireButton size="sm" variant="soft" onClick={() => onLocate(target)}>{view.show}</QuireButton>
          </div>}
        {view.changes.length ? view.decided
          ? <QuireCollapsible variant="plain" triggerVariant="text" indicatorPlacement="inline" title={view.details}>
            <ReviewChanges {...list} changes={view.changes}/>
          </QuireCollapsible>
          : <>
            <ReviewChanges {...list} changes={view.first}/>
            {view.rest.length > 0 && <QuireCollapsible key={preview.id} variant="plain" triggerVariant="text" indicatorPlacement="inline"
              lazyMount title={view.more}><ReviewChanges {...list} changes={view.rest}/></QuireCollapsible>}
          </>
          : !view.decided && (view.textDiff ? <QuireDiffViewer patch={view.textDiff} label={view.text} maxHeight={240}/>
            : <QuireTypography variant="helper" className="qk-ai-chat__secondary">{view.unchanged}</QuireTypography>)}
        {diagnostics && <QuireCollapsible variant="plain" triggerVariant="text" indicatorPlacement="inline" title={view.diagnostics}>
          <QuireSpace block orientation="vertical" gap="surfaceCompact">
            {view.viewDiff && <QuireDiffViewer patch={view.viewDiff} label={view.view} maxHeight={240}/>}
            <QuireDiffViewer patch={view.structureDiff} label={view.structure} maxHeight={240}/>
          </QuireSpace>
        </QuireCollapsible>}
      </QuireSpace>
    </QuireChatConfirmation>
  </section>;
}
