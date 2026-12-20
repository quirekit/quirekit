import type { HtmlSandboxHandle } from "@quirekit/html-sandbox/browser";
import type { HtmlSandboxDiagnostic, HtmlSandboxEvent, HtmlSandboxState } from "@quirekit/html-sandbox";
import type { HtmlSandboxComponentEvents, QuireKitHtmlSandboxProps } from "../../components/html-sandbox/types";


/** @param setting - Fixed or adaptive height policy. @returns Validated viewport bounds. */
export function sandboxBounds(setting: QuireKitHtmlSandboxProps["height"]) {
  /** @param value - Host dimension. @param fallback - Default dimension. @returns Finite bounded height. */
  const clamp = (value: number | undefined, fallback: number): number => Number.isFinite(value) ? Math.min(2000, Math.max(80, value!)) : fallback;
  if (typeof setting === "number" || setting === undefined) return { auto: false, min: 80, max: 2000, initial: clamp(setting, 320) };
  const min = clamp(setting.min, 160), max = Math.max(min, clamp(setting.max, 800));
  return { auto: true, min, max, initial: Math.max(min, Math.min(max, clamp(setting.initial, 320))) };
}

/**
 * One lazy browser session per physical mount. Never resume an obsolete load after stop or unmount.
 * @param container - Dedicated host element.
 * @param initial - Starting source and execution policy.
 * @param fallbackIdentity - Stable component identity.
 * @param events - Framework-specific view updates.
 * @returns Lifecycle operations for the mounted host.
 */
export function mountSandbox(container: HTMLElement, initial: QuireKitHtmlSandboxProps,
  fallbackIdentity: string, events: HtmlSandboxComponentEvents) {
  let state: HtmlSandboxState = { phase: "idle", dirty: false, runId: 0 };
  let props = initial;
  let loading = false;
  let runtime: HtmlSandboxHandle | undefined;
  let load: Promise<void> | undefined;
  let disposed = false;
  let paused = false;
  let geometryTick = 0;
  let geometryChanges = 0;
  let geometryFrozen = false;

  /** @returns Current controller input. */
  const readSource = () => ({ html: props.html, complete: props.complete ?? true, identity: props.identity ?? fallbackIdentity });
  let source = readSource();
  let bounds = sandboxBounds(initial.height);
  let measured = bounds.initial;
  /** @param next - Committed component inputs. @param configure - A nested configuration changed. */
  function update(next: QuireKitHtmlSandboxProps, configure = false) {
    const previous = props;
    props = next;
    const nextBounds = sandboxBounds(props.height);
    if (bounds.auto !== nextBounds.auto || bounds.initial !== nextBounds.initial || bounds.min !== nextBounds.min || bounds.max !== nextBounds.max) {
      bounds = nextBounds;
      geometryFrozen = false;
      geometryChanges = 0;
      if (measured !== bounds.initial) events.resize(measured = bounds.initial);
    }
    if (configure || previous.config !== props.config) runtime?.configure(props.config ?? {});
    const nextSource = readSource();
    if (nextSource.html !== source.html || nextSource.identity !== source.identity || nextSource.complete !== source.complete) {
      source = nextSource;
      runtime?.update(source);
    }
  }

  /** @param diagnostic - Bounded plain-text report. */
  function diagnostic(diagnostic: HtmlSandboxDiagnostic): void {
    events.diagnostic(diagnostic);
  }
  /** @param event - Validated controller event. */
  function receive(event: HtmlSandboxEvent): void {
    if (disposed) return;
    if (event.type === "state") {
      if (event.state.runId !== state.runId || event.state.phase === "idle") { geometryFrozen = false; geometryChanges = 0; }
      state = event.state;
      events.state(event.state);
    } else if (event.type === "diagnostic") diagnostic(event.diagnostic);
    else if (event.type === "exit") events.exit();
    else if (event.type === "resize" && bounds.auto && !geometryFrozen) {
      const next = Math.max(bounds.min, Math.min(bounds.max, Math.ceil(event.height)));
      if (next === measured) return;
      const now = Date.now();
      if (now - geometryTick > 2000) { geometryTick = now; geometryChanges = 0; }
      if (++geometryChanges > 30) {
        geometryFrozen = true;
        diagnostic({ code: "sandbox.resize-unstable", message: "sandbox.resize-unstable", level: "warn", untrusted: false });
        return;
      }
      measured = next;
      events.resize(next);
    }
  }
  /** Load only for mounted sandbox consumers; imports do not touch browser globals. */
  async function initialize(): Promise<void> {
    if (disposed || runtime || loading) return;
    events.pending(true);
    loading = true;
    try {
      const { createHtmlSandbox } = await import("@quirekit/html-sandbox/browser");
      if (disposed) return;
      runtime = createHtmlSandbox({ container: container, source: source, ...(props.config ? { config: props.config } : {}), ...(props.title ? { title: props.title } : {}), onEvent: receive });
      if (paused) runtime.stop();
    } catch (error) {
      if (!disposed) {
        state = { phase: "failed", dirty: false, runId: 0 };
        events.state(state);
        diagnostic({ code: "sandbox.initialize-failed", message: String(error).slice(0, 4096), level: "error", untrusted: false });
      }
    } finally { if (!disposed) events.pending(false); loading = false; }
  }
  /** @returns Admission result, after any pending module load. */
  async function run(): Promise<boolean> {
    paused = false;
    const identity = source.identity;
    const previousRun = state.runId;
    const wasPending = !runtime;
    if (!runtime) { if (!loading) load = initialize(); await load; }
    if (disposed || paused || source.identity !== identity) return false;
    if (wasPending && state.runId > previousRun && (state.phase === "starting" || state.phase === "running")) return true;
    runtime?.configure(props.config ?? {});
    runtime?.update(source);
    return runtime?.run() ?? false;
  }
  /** Also cancels a run waiting for the dynamic import to finish. */
  function stop(): void { paused = true; runtime?.stop(); }

  load = initialize();
  /** Release the frame even when the application unmounts during startup. */
  function destroy(): void { disposed = true; runtime?.destroy(); runtime = undefined; }
  return { update, run, stop, destroy };
}
