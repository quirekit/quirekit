import { Fragment, useMemo } from "react";
import { QuireButton, QuireCollapsible } from "@quirekit/ui-react";
import { chatReviewChange, type AiChatLocale } from "@quirekit/ai-chat/session";
import type { QuireDocumentChange } from "@quirekit/ai-runtime";
import type { AiChatDocumentReviewProps } from "../types";
import { ReviewImages } from "./images";

/** @param props - A projected text and format change. @returns A visual explanation, including preserved text and replacements. */
function Entry({ row }: { row: ReturnType<typeof chatReviewChange> }) {
  const Tag = row.change.kind === "inserted" ? "ins" : "del";
  return <>
    {row.where && <span className="qk-ai-review__where">{row.where}</span>}
    {row.change.decision && <span className="qk-ai-review__what">
      <span className="qk-ai-review__tag">{row.tag}</span>
      <span className="qk-ai-review__where">{row.excerpt}</span>
    </span>}
    {row.change.kind !== "edited" && <span className="qk-ai-review__what">
      <span className="qk-ai-review__tag">{row.tag}</span>
      <Tag className="qk-ai-review__text">{row.excerpt}</Tag>
      {row.empty && <span className="qk-ai-review__where">{row.empty}</span>}
    </span>}
    {row.pieces && <span className="qk-ai-review__what">
      {row.pieces.map((piece, i) => <Fragment key={i}>
        {piece.kind === "removed" ? <del className="qk-ai-review__text">{piece.text}</del>
          : piece.kind === "inserted" ? <>
            {piece.replacement && <span className="qk-ai-review__replacement" aria-hidden="true">→</span>}
            <ins className="qk-ai-review__text">{piece.text}</ins>
          </> : <span>{piece.text}</span>}
      </Fragment>)}
    </span>}
    {row.formats.length > 0 && !row.disclosure && <span className="qk-ai-review__formats">
      {row.formats.map((format, index) => <span key={index}>{format}</span>)}
    </span>}
  </>;
}

/** @param props - One visible group of SDK-owned changes. @returns Formatted changes, local location controls and object previews. */
export function ReviewChanges({ changes, locale, onLocate, resolveImage }: Pick<AiChatDocumentReviewProps, "onLocate" | "resolveImage"> & {
  changes: readonly QuireDocumentChange[]; locale: AiChatLocale;
}) {
  const rows = useMemo(() => changes.map(change => chatReviewChange(change, locale)), [changes, locale]);
  return <ol className="qk-ai-review__changes">
    {rows.map((row, index) => <li key={index} className="qk-ai-review__change" data-kind={row.change.kind}>
      {onLocate && row.change.source ? <QuireButton layout="content" type="button" className="qk-ai-review__entry" title={row.locate}
        onClick={() => onLocate(row.change)}><Entry row={row}/></QuireButton> : <div className="qk-ai-review__entry"><Entry row={row}/></div>}
      {row.disclosure && <QuireCollapsible variant="plain" size="sm" triggerVariant="text" indicatorPlacement="inline" title={row.disclosure}
        lazyMount trigger={<span className="qk-ai-review__format-label">{row.disclosure}</span>}>
        <div className="qk-ai-review__formats">{row.formats.map((format, i) => <span key={i}>{format}</span>)}</div>
      </QuireCollapsible>}
      {resolveImage && !!row.change.objects?.length && <ReviewImages objects={row.change.objects} locale={locale} resolve={resolveImage}/>}
    </li>)}
  </ol>;
}
