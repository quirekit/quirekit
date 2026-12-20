import { useState } from "react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireCodeBlock } from "../code/block";
import type { ViewerSourceProps } from "./types";

/** @param value - Requested limit. @param min - Minimum useful amount. @param fallback - Invalid-input default. @returns A safe integer. */
export function bounded(value: number, min: number, fallback: number) {
  return Number.isFinite(value) ? Math.max(min, Math.trunc(value)) : fallback;
}

/** @param props - Original source and viewport budget. @returns A host-expandable raw source fallback. */
export function ViewerSource({ language, source, limit, maxHeight, label }: ViewerSourceProps) {
  const text = useQuireKitMessages(language === "json" ? "jsonViewer" : "diffViewer");
  const [expanded, setExpanded] = useState(false);
  const clipped = !expanded && source.length > limit;
  const prefix = "qk-" + language + "-viewer__";
  return <div className={prefix + "source"}>
    <QuireCodeBlock code={clipped ? source.slice(0, limit) + "\n…" : source} language={language} header={false}
      copy={false} variant="plain" density="compact" maxHeight={maxHeight} ariaLabel={text.sourceContent(label)} />
    {source.length > limit && <button className={prefix + "expand-source"} type="button" onClick={() => setExpanded(!expanded)}>
      {expanded ? text.collapseSource : text.showFullSource}
    </button>}
  </div>;
}
