import { parseJsonForViewer } from "@quirekit/ui/shared";
import { useMemo, useState, type CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { QuireSegmented } from "../../fields/choice/radio";
import { QuireClipboard } from "../../navigation";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { bounded, ViewerSource } from "./shared";
import type { JsonNodeProps, QuireJsonViewerProps } from "./types";

/** @param depth - Current nesting level. @returns Depth consumed by the tree's indentation recipe. */
function indentation(depth: number) {
  return { "--qk-json-depth": depth } as CSSProperties;
}

/** @param props - Parsed value and local display budgets. @returns One disclosure or serialized scalar. */
function JsonNode({ value, name, depth, maxDepth, pageSize, maxValueLength }: JsonNodeProps) {
  const text = useQuireKitMessages("jsonViewer");
  const [open, setOpen] = useState(depth === 0);
  const [count, setCount] = useState(pageSize);
  const [expanded, setExpanded] = useState(false);
  const entries = useMemo(() => value !== null && typeof value === "object"
    ? Object.entries(value as Record<string, unknown>) : null, [value]);
  const array = Array.isArray(value);
  const scalar = entries ? "" : JSON.stringify(value) ?? "null";
  const key = name !== null && <span className="qk-json-viewer__key">{name}<span className="qk-json-viewer__punctuation">: </span></span>;
  return <div className="qk-json-viewer__node" style={indentation(depth)}>
    {entries ? <div className="qk-json-viewer__branch" data-state={open ? "open" : "closed"}>
      <button type="button" className="qk-json-viewer__summary" aria-expanded={open} onClick={() => setOpen(!open)}>
        {key}<span className="qk-json-viewer__punctuation">{array ? "[" : "{"}</span>
        <span className="qk-json-viewer__count">{text.entries(entries.length)}</span>
      </button>
      {open && (depth < maxDepth ? <>
        {entries.slice(0, count).map(([field, child]) => <JsonNode key={field} name={field} value={child}
          depth={depth + 1} maxDepth={maxDepth} pageSize={pageSize} maxValueLength={maxValueLength} />)}
        {count < entries.length && <button type="button" className="qk-json-viewer__more" style={indentation(depth + 1)}
          onClick={() => setCount(Math.min(entries.length, count + pageSize))}>
          {text.showMore(Math.min(pageSize, entries.length - count))}
        </button>}
      </> : <div className="qk-json-viewer__limit" style={indentation(depth + 1)}>{text.depthLimit}</div>)}
      {open && <div className="qk-json-viewer__close" style={indentation(depth)}>{array ? "]" : "}"}</div>}
    </div> : <div className="qk-json-viewer__scalar">
      {key}<span data-kind={value === null ? "null" : typeof value} className="qk-json-viewer__value">
        {expanded || scalar.length <= maxValueLength ? scalar : scalar.slice(0, maxValueLength) + "…"}
      </span>
      {scalar.length > maxValueLength && <button type="button" className="qk-json-viewer__more" onClick={() => setExpanded(!expanded)}>
        {expanded ? text.collapseValue : text.expandValue}
      </button>}
    </div>}
  </div>;
}

/** @param props - Raw JSON and rendering policy. @returns A safe tree when available, or the original text. */
export const QuireJsonViewer = /* @__PURE__ */ withRef(function QuireJsonViewer({ source, view, defaultView = "tree", maxTreeCharacters = 100_000,
  maxDepth = 12, pageSize = 80, maxValueLength = 180, maxHeight = 400, label, onViewChange,
  className, ...rest }: QuireJsonViewerProps) {
  const text = useQuireKitMessages("jsonViewer");
  const title = label ?? text.label;
  const [selected, select] = useControllable(view, defaultView, onViewChange);
  const limit = Math.max(1, Math.trunc(maxTreeCharacters)) || 100_000;
  const parsed = useMemo(() => parseJsonForViewer(source, limit), [source, limit]);
  return <section {...rest} className={cx("qk-json-viewer", className)} data-qk-not-prose="" aria-label={title}>
    <div className="qk-json-viewer__toolbar">
      {parsed.kind === "tree" ? <QuireSegmented value={selected} label={text.viewSwitch(title)} size="xs"
        items={[{ value: "tree", label: text.tree }, { value: "source", label: text.source }]}
        onValueChange={next => { if (next === "tree" || next === "source") select(next); }} />
        : <span className="qk-json-viewer__fallback">{parsed.kind === "large" ? text.tooLarge : text.invalid}</span>}
      <QuireClipboard className="qk-json-viewer__copy" value={source} target={text.copyTarget} mode="icon" size="xs" variant="text" />
    </div>
    {selected === "tree" && parsed.kind === "tree"
      ? <div className="qk-json-viewer__tree" style={{ maxHeight: Number.isFinite(maxHeight) ? Math.max(80, maxHeight) : 400 }}
        tabIndex={0} aria-label={text.treeContent(title)}>
        <JsonNode key={source} value={parsed.value} name={null} depth={0} maxDepth={bounded(maxDepth, 1, 12)}
          pageSize={bounded(pageSize, 1, 80)} maxValueLength={bounded(maxValueLength, 16, 180)} />
      </div>
      : <ViewerSource key={source} language="json" source={source} limit={limit} maxHeight={maxHeight} label={title} />}
  </section>;
});
