import type { HtmlSandboxDiagnostic, HtmlSandboxState } from "@quirekit/html-sandbox";
import { mountSandbox, sandboxBounds } from "@quirekit/ui/shared";
import { useId, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { inertAttribute, withRef } from "../shared/react";
import { QuireButton } from "../button/button";
import { QuireCodeBlock, QuireProsePreview } from "../content";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import type { QuireHtmlSandboxProps } from "./types";

/** @param props - Document source, admission policy and optional interaction gate. @returns Sandbox with source and bounded diagnostics. */
export const QuireHtmlSandbox = /* @__PURE__ */ withRef(function QuireHtmlSandbox(props: QuireHtmlSandboxProps) {
  const { ref, title, identity, complete = true, html, config, interactionGated, height: setting,
    onStateChange, onDiagnostic, onResize, className, ...attrs } = props;
  const text = useQuireKitMessages("htmlSandbox");
  const name = title ?? text.title;
  const outer = useRef<HTMLElement>(null);
  const [host, mount] = useState<HTMLDivElement | null>(null);
  const id = "html-sandbox-" + useId();
  const session = useRef<ReturnType<typeof mountSandbox> | null>(null);
  const latest = useRef(props);
  const [state, setState] = useState<HtmlSandboxState>({ phase: "idle", dirty: false, runId: 0 });
  const [pending, wait] = useState(true);
  const [logs, log] = useState<readonly HtmlSandboxDiagnostic[]>([]);
  const [height, size] = useState(() => sandboxBounds(setting).initial);
  const [entered, enter] = useState(false);
  const [expanded, expand] = useState(false);
  const active = state.phase === "starting" || state.phase === "running";
  const status = !complete ? text.incomplete : config?.execution === "disabled" ? text.disabled : state.dirty ? text.dirty : text[state.phase];
  /** Return to a keyboard-accessible host action. */
  function leave() {
    enter(false);
    outer.current?.querySelector("button")?.focus();
  }
  useLayoutEffect(() => { latest.current = props; });
  useLayoutEffect(() => {
    if (!host) return;
    let runId = 0;
    session.current = mountSandbox(host, latest.current, id, {
      state: next => {
        if (next.runId !== runId || next.phase === "idle") log([]);
        runId = next.runId;
        setState(next);
        latest.current.onStateChange?.(next);
      },
      pending: wait, exit: leave,
      resize: value => { size(value); latest.current.onResize?.(value); },
      diagnostic: entry => { log(items => [...items.slice(-199), entry]); latest.current.onDiagnostic?.(entry); }
    });
    return () => { session.current?.destroy(); session.current = null; };
  }, [host, id]);
  useLayoutEffect(() => { session.current?.update(latest.current); }, [html, config, setting, identity, complete]);
  useLayoutEffect(() => { enter(false); }, [identity, state.runId, active]);
  useLayoutEffect(() => { if (entered) host?.querySelector("iframe")?.focus(); }, [entered, host]);
  useImperativeHandle(ref, () => ({ run: async () => session.current?.run() ?? false, stop: () => session.current?.stop() }), []);
  return <section ref={outer} {...attrs} className={cx("qk-html-sandbox", className)} aria-label={name}
    data-qk-not-prose="" data-qk-not-typography="" data-phase={state.phase}>
    <div className="qk-html-sandbox__toolbar">
      <span className="qk-html-sandbox__title">{name}</span>
      <span className="qk-html-sandbox__status" role="status">{status}</span>
      <QuireButton variant="soft" disabled={!complete || config?.execution === "disabled" || pending}
        onClick={() => { void session.current?.run(); }}>{active ? text.rerun : text.run}</QuireButton>
      <QuireButton disabled={!active && !pending} onClick={() => session.current?.stop()}>{text.stop}</QuireButton>
      {interactionGated && entered && <QuireButton onClick={leave}>{text.leave}</QuireButton>}
    </div>
    <QuireProsePreview label={name} source={<QuireCodeBlock code={html} language="html" variant="plain" maxHeight={height} />}>
      <div className="qk-html-sandbox__viewport" style={{ height }}>
        <div ref={mount} className="qk-html-sandbox__mount" inert={inertAttribute(!!interactionGated && !entered)} />
        {!active ? <div className="qk-html-sandbox__placeholder"><span>{status}</span></div>
          : interactionGated && !entered && <div className="qk-html-sandbox__gate">
            <QuireButton variant="solid" onClick={e => { e.stopPropagation(); enter(true); }}>{text.enter}</QuireButton>
          </div>}
      </div>
    </QuireProsePreview>
    {!!logs.length && <div className="qk-html-sandbox__diagnostics">
      <QuireButton aria-expanded={expanded} onClick={() => expand(!expanded)}>{text.logs} · {logs.length}</QuireButton>
      {expanded && <ol className="qk-html-sandbox__logs" aria-label={text.logs}>
        {logs.map((entry, index) => <li key={index}><span>{entry.level} · {entry.code}</span><pre>{entry.message}</pre></li>)}
      </ol>}
    </div>}
  </section>;
});
