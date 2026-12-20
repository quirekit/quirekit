import { parseTerminalOutput } from "@quirekit/ui/shared";
import { useCallback, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireButton } from "../../button/button";
import { QuireClipboard } from "../../navigation";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { QuireCodeBlock } from "../code/block";
import type { QuireTerminalOutputProps } from "./types";

/** @param props - Ordered output chunks and process state. @returns Read-only text with opt-in tail following. */
export const QuireTerminalOutput = /* @__PURE__ */ withRef(function QuireTerminalOutput({ chunks, state = "running", exitCode, label, maxHeight = 360, maxVisibleCharacters = 80_000,
  truncated, ref, className, ...rest }: QuireTerminalOutputProps) {
  const text = useQuireKitMessages("terminalOutput");
  const title = label ?? text.label;
  const viewport = useRef<HTMLDivElement>(null);
  const [following, setFollowing] = useState(true);
  const [source, setSource] = useState(false);
  const projection = useMemo(() => parseTerminalOutput(chunks, maxVisibleCharacters), [chunks, maxVisibleCharacters]);
  const raw = useMemo(() => chunks.map(chunk => chunk.text).join(""), [chunks]);
  const scrollToLatest = useCallback(() => {
    const node = viewport.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
    setFollowing(true);
  }, []);
  useImperativeHandle(ref, () => ({ scrollToLatest }), [scrollToLatest]);
  useLayoutEffect(() => {
    if (following && !source) scrollToLatest();
  }, [projection, source, following, scrollToLatest]);

  return <section {...rest} className={cx("qk-terminal-output", className)} data-qk-not-prose="" aria-label={title} data-state={state}>
    <div className="qk-terminal-output__toolbar">
      <span className="qk-terminal-output__status" data-state={state} aria-live="polite">
        {text[state]}{exitCode !== undefined && " · " + text.exitCode(exitCode)}
      </span>
      <span className="qk-terminal-output__tools">
        <QuireButton size="xs" variant="ghost" onClick={() => setSource(!source)}>{source ? text.rendered : text.source}</QuireButton>
        {!truncated && raw && <QuireClipboard value={raw} target={text.copyTarget} mode="icon" size="xs" variant="text" />}
      </span>
    </div>
    {source ? <QuireCodeBlock code={raw.replaceAll("\u001b", "\\x1b").replaceAll("\u0007", "\\x07")}
      language="text" header={false} copy={false} variant="plain" density="compact" maxHeight={maxHeight}
      ariaLabel={text.sourceContent(title)} />
      : <div ref={viewport} className="qk-terminal-output__viewport" tabIndex={0} aria-label={text.content(title)}
        style={{ maxHeight: Number.isFinite(maxHeight) ? Math.max(80, maxHeight) : 360 }}
        onScroll={({ currentTarget: node }) => setFollowing(node.scrollHeight - node.scrollTop - node.clientHeight <= 32)}>
        <pre className="qk-terminal-output__content" dir="ltr">
          {projection.clipped && <span className="qk-terminal-output__clipped">… {text.clipped}{"\n"}</span>}
          {projection.spans.map((span, index) => <span key={index} data-stream={span.stream} data-color={span.color}
            data-bold={span.bold || undefined} data-dim={span.dim || undefined} data-underline={span.underline || undefined}>
            {span.text}
          </span>)}
          {!projection.spans.length && <span className="qk-terminal-output__empty">{text.empty}</span>}
        </pre>
      </div>}
    {(truncated || (!following && !source)) && <div className="qk-terminal-output__foot">
      {truncated && <span className="qk-terminal-output__truncated">{truncated}</span>}
      {!following && !source && <QuireButton size="xs" variant="ghost" className="qk-terminal-output__follow"
        onClick={scrollToLatest}>{text.follow}</QuireButton>}
    </div>}
  </section>;
});
