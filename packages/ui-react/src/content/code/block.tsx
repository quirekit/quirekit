import { codeBlockColors, codeLines, quireKitEditorIconData } from "@quirekit/ui/shared";
import { useId, useLayoutEffect, useMemo, useRef } from "react";
import { withoutRef, withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { QuireCodeBlockHeader, SourceCopy } from "./header";
import type { QuireCodeBlockActionContext, QuireCodeBlockProps } from "./types";

/** @param props - Source and annotation rules. @returns Safe text rows or the supplied syntax renderer. */
function CodeBody({ code, language, renderCode, renderLine, lineNumbers, startLine, highlightedLines,
  addedLines, removedLines }: QuireCodeBlockProps) {
  const annotated = lineNumbers || highlightedLines?.length || addedLines?.length || removedLines?.length || renderLine;
  const rows = useMemo(() => {
    if (renderCode || !annotated) return null;
    const highlights = new Set(highlightedLines);
    const added = new Set(addedLines);
    const removed = new Set(removedLines);
    return codeLines(code, startLine).map(line => ({
      line, highlighted: highlights.has(line.number),
      change: removed.has(line.number) ? "removed" : added.has(line.number) ? "added" : undefined
    }));
  }, [code, startLine, annotated, renderCode, highlightedLines, addedLines, removedLines]);
  if (renderCode) return renderCode({ code, language });
  if (!rows) return <code>{code}</code>;
  return <code className="qk-code-block__lines">
    {rows.map(({ line, highlighted, change }) => <span key={line.number} className="qk-code-block__line"
      data-highlighted={highlighted ? "" : undefined} data-change={change}>
      {lineNumbers && <span className="qk-code-block__number" aria-hidden="true">{line.number}</span>}
      {Boolean(addedLines?.length || removedLines?.length) && <span className="qk-code-block__change" aria-hidden="true">
        {change === "removed" ? "−" : change === "added" ? "+" : " "}
      </span>}
      <span className="qk-code-block__line-text">{renderLine ? renderLine(line) : line.text}</span>
    </span>)}
  </code>;
}

/** @param props - Source, header actions and presentation. @returns A labelled, optionally collapsible code frame. */
export const QuireCodeBlock = /* @__PURE__ */ withRef(function QuireCodeBlock(props: QuireCodeBlockProps) {
  const { code, filename, language, variant = "soft", density = "regular", header = true, scheme = "auto",
    lineNumbers, startLine, highlightedLines, addedLines, removedLines, copy = true, maxHeight = 400, wrap,
    collapsible = false, collapsed, defaultCollapsed = true, ariaLabel, title, actions, navigation,
    renderLine, renderCode, onCollapsedChange, onCopy, onCopyError, className, style, ...rest } = props;
  const text = useQuireKitMessages("codeBlock");
  const [closed, setClosed] = useControllable(collapsed, defaultCollapsed, onCollapsedChange);
  const hidden = collapsible && closed;
  const viewport = useRef<HTMLPreElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = "qk-code-" + useId();
  const panelId = id + "-panel";
  const height = Number.isFinite(maxHeight) ? Math.max(48, maxHeight) : 400;
  const toggleLabel = hidden ? text.expand : text.collapse;
  const contentProps: QuireCodeBlockActionContext["contentProps"] = scheme === "auto" ? {}
    : { "data-qk-scheme": scheme, style: codeBlockColors[scheme] };
  // Streaming updates should not duplicate a full palette or force an unchanged style diff.
  const palette = contentProps.style;
  const surface = useMemo(() => style && palette ? { ...palette, ...style } : style ?? palette, [style, palette]);
  useLayoutEffect(() => {
    const node = viewport.current;
    if (hidden && node?.contains(node.ownerDocument.activeElement)) trigger.current?.focus({ preventScroll: true });
  }, [hidden]);
  return <div {...rest} className={cx("qk-code-block", className)} data-qk-not-prose=""
    data-variant={variant} data-density={density} {...contentProps} style={surface}>
    {navigation != null && <div className="qk-code-block__navigation">
      {typeof navigation === "function" ? navigation({ contentId: panelId }) : navigation}
    </div>}
    <div id={panelId} className="qk-code-block__frame" role={navigation != null ? "tabpanel" : undefined}
      aria-label={navigation != null ? ariaLabel ?? filename ?? language ?? text.code : undefined}>
      {header || collapsible || title != null || actions != null
        ? <QuireCodeBlockHeader code={code} language={language} filename={filename} copy={copy}
          onCopy={onCopy} onCopyError={onCopyError} title={title} actions={<>
            {typeof actions === "function" ? actions({ contentProps }) : actions}
            {collapsible && <button ref={trigger} type="button" className="qk-code-block__toggle"
              aria-controls={id} aria-expanded={!hidden} aria-label={toggleLabel} title={toggleLabel}
              onClick={() => setClosed(!hidden)}>
              <QuireIcon data={hidden ? quireKitEditorIconData.chevronRight : quireKitEditorIconData.chevronDown} />
            </button>}
          </>} />
        : copy && <div className="qk-code-block__floating">
          <SourceCopy code={code} onCopy={onCopy} onCopyError={onCopyError} />
        </div>}
      <pre id={id} ref={viewport} className={cx("qk-code-block__viewport", wrap && "qk-code-block__viewport--wrap")}
        hidden={hidden} style={{ maxHeight: height }} tabIndex={0} aria-label={ariaLabel ?? filename ?? text.code}>
        <CodeBody {...withoutRef(props)} />
      </pre>
    </div>
  </div>;
});
