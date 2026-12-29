import { useLayoutEffect, useRef } from "react";
import { mdPropertyValue, watchMdPropertyOverflow } from "@quirekit/md-editor/controls";
import { QuireTag } from "@quirekit/ui-react";
import type { DocumentProperty } from "@quirekit/msfe-markdown-extras";

/** @param props - One accepted value and the row's disclosure state. @returns Typed preview with bounded list and text display. */
export function PropertyValue({ entry, expanded, english, overflow }: {
  entry: DocumentProperty; expanded: boolean; english: boolean; overflow: (value: boolean) => void;
}) {
  const root = useRef<HTMLSpanElement>(null);
  const preview = mdPropertyValue(entry, expanded, english);
  useLayoutEffect(() => {
    if (!expanded && root.current) return watchMdPropertyOverflow(root.current, entry, overflow);
  }, [entry, expanded, overflow]);
  return <span ref={root} className="md-properties__value-content">
    {preview.items ? <span className="md-properties__tags">
      {preview.items.map((value, index) => <QuireTag key={index} size="sm" truncate={!expanded} maxWidth={expanded ? "100%" : "18ch"}>
        <span data-property-truncation className="md-properties__tag-text" title={String(value)}>{String(value)}</span>
      </QuireTag>)}
      {preview.more > 0 && <span className="md-properties__muted">+{preview.more}</span>}
      {!preview.items.length && <span className="md-properties__muted">{preview.emptyList}</span>}
    </span> : typeof entry.value === "boolean" ?
      <QuireTag size="sm" color={entry.value ? "success" : "neutral"} icon={entry.value ? "check" : "minus"}>{String(entry.value)}</QuireTag> :
      <span data-property-truncation className={"md-properties__text" + (expanded ? "" : " md-properties__text--collapsed")
        + (preview.muted ? " md-properties__muted" : "")}>{preview.text}</span>}
  </span>;
}
