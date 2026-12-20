import { diffWindow, parseDiffForViewer } from "@quirekit/ui/shared";
import { useMemo, useState, type CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { QuireSegmented } from "../../fields/choice/radio";
import { QuireClipboard } from "../../navigation";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { bounded, ViewerSource } from "./shared";
import type { HunkProps, QuireDiffViewerProps } from "./types";

/** @param props - Verified change group and initial line limit. @returns Collapsible rows with stable gutter numbering. */
function Hunk({ hunk, limit }: HunkProps) {
  const text = useQuireKitMessages("diffViewer");
  const [open, setOpen] = useState(true);
  const [all, setAll] = useState(false);
  const window = useMemo(() => diffWindow(hunk.rows, all ? Infinity : limit), [hunk.rows, all, limit]);
  return <section className="qk-diff-viewer__hunk" aria-label={text.hunk(hunk.index + 1)}>
    <button type="button" className="qk-diff-viewer__hunk-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
      <span className="qk-diff-viewer__chevron" aria-hidden="true">{open ? "⌄" : "›"}</span>
      <span className="qk-diff-viewer__hunk-header">{hunk.header}</span>
      <span className="qk-diff-viewer__hunk-count">+{hunk.additions} −{hunk.removals}</span>
    </button>
    {open && <div className="qk-diff-viewer__hunk-body" style={{ "--qk-diff-number-digits": window.digits } as CSSProperties}>
      {window.before > 0 && <button type="button" className="qk-diff-viewer__reveal" onClick={() => setAll(true)}>
        {text.revealBefore(window.before)}
      </button>}
      {window.visible.map((row, index) => <div key={window.before + index} className="qk-diff-viewer__line" data-kind={row.kind}>
        <span className="qk-diff-viewer__number" aria-label={row.oldNumber === null ? undefined : text.oldLine(row.oldNumber)}>
          {row.oldNumber}
        </span>
        <span className="qk-diff-viewer__number" aria-label={row.newNumber === null ? undefined : text.newLine(row.newNumber)}>
          {row.newNumber}
        </span>
        <span className="qk-diff-viewer__marker" aria-label={row.kind === "added" ? text.added : row.kind === "removed" ? text.removed : undefined}
          aria-hidden={row.kind === "context" || row.kind === "note" ? true : undefined}>
          {row.kind === "added" ? "+" : row.kind === "removed" ? "−" : " "}
        </span>
        <span className="qk-diff-viewer__text">{row.text}</span>
      </div>)}
      {window.after > 0 && <button type="button" className="qk-diff-viewer__reveal" onClick={() => setAll(true)}>
        {text.revealAfter(window.after)}
      </button>}
    </div>}
  </section>;
}

/** @param props - Original patch and structured display budgets. @returns Verified changes with a raw fallback. */
export const QuireDiffViewer = /* @__PURE__ */ withRef(function QuireDiffViewer({ patch, label, view, defaultView = "diff", maxStructuredCharacters = 150_000,
  maxVisibleLines = 120, maxHeight = 480, onViewChange, className, ...rest }: QuireDiffViewerProps) {
  const text = useQuireKitMessages("diffViewer");
  const title = label ?? text.label;
  const [selected, select] = useControllable(view, defaultView, onViewChange);
  const limit = bounded(maxStructuredCharacters, 1, 150_000);
  const visible = bounded(maxVisibleLines, 2, 120);
  const parsed = useMemo(() => parseDiffForViewer(patch, limit), [patch, limit]);
  return <section {...rest} className={cx("qk-diff-viewer", className)} data-qk-not-prose="" aria-label={title}>
    <div className="qk-diff-viewer__toolbar">
      {parsed.kind === "diff" ? <>
        <QuireSegmented value={selected} label={text.viewSwitch(title)} size="xs"
          items={[{ value: "diff", label: text.diff }, { value: "source", label: text.source }]}
          onValueChange={next => { if (next === "diff" || next === "source") select(next); }} />
        <span className="qk-diff-viewer__totals">+{parsed.additions} −{parsed.removals}</span>
      </> : <span className="qk-diff-viewer__fallback">{parsed.kind === "large" ? text.tooLarge : text.invalid}</span>}
      <QuireClipboard className="qk-diff-viewer__copy" value={patch} target={text.copyTarget} mode="icon" size="xs" variant="text" />
    </div>
    {selected === "diff" && parsed.kind === "diff"
      ? <div key={patch} className="qk-diff-viewer__content" style={{ maxHeight: Number.isFinite(maxHeight) ? Math.max(80, maxHeight) : 480 }}
        tabIndex={0} aria-label={text.diffContent(title)}>
        {parsed.segments.map((segment, index) => segment.kind === "metadata"
          ? <div key={index} className="qk-diff-viewer__metadata">
            {segment.lines.map((line, row) => <div key={row}>{line}</div>)}
          </div>
          : <Hunk key={index} hunk={segment.hunk} limit={visible} />)}
      </div>
      : <ViewerSource key={patch} language="diff" source={patch} limit={limit} maxHeight={maxHeight} label={title} />}
  </section>;
});
