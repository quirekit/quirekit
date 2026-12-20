import { onBeforeUnmount, onMounted, ref, shallowRef, useId, watch, type ShallowRef } from "vue";
import type { HtmlSandboxDiagnostic, HtmlSandboxState } from "@quirekit/html-sandbox";
import { mountSandbox, sandboxBounds } from "../../components/html-sandbox/runtime";
import type { HtmlSandboxComponentEvents, QuireKitHtmlSandboxProps } from "../../components/html-sandbox/types";

/** Bind one lazy browser controller to the Vue lifecycle without duplicating execution state.
 * @param props - Readonly component inputs. @param events - Typed public event sink. @param mount - Template-owned container ref. @returns Mount, state and actions.
 */
export function useHtmlSandboxRuntime(props: QuireKitHtmlSandboxProps, events: Omit<HtmlSandboxComponentEvents, "pending">, mount: ShallowRef<HTMLElement | undefined>) {
  const state = shallowRef<HtmlSandboxState>({ phase: "idle", dirty: false, runId: 0 });
  const logs = shallowRef<readonly HtmlSandboxDiagnostic[]>([]);
  const height = ref(sandboxBounds(props.height).initial);
  const pending = ref(true);
  const id = `html-sandbox-${useId()}`;
  let session: ReturnType<typeof mountSandbox> | undefined;
  let mounted = false;
  /** Attach only after both the component and the tab content have mounted. */
  function attach(): void {
    if (!mounted || !mount.value || session) return;
    session = mountSandbox(mount.value, { ...props }, id, {
      state: next => {
        if (next.runId !== state.value.runId || next.phase === "idle") logs.value = [];
        state.value = next;
        events.state(next);
      },
      diagnostic: entry => { logs.value = [...logs.value.slice(-199), entry]; events.diagnostic(entry); },
      pending: value => { pending.value = value; },
      resize: value => { height.value = value; events.resize(value); },
      exit: events.exit
    });
  }
  onMounted(() => { mounted = true; attach(); });
  watch(mount, attach, { flush: "post" });
  watch(() => [props.html, props.complete, props.identity, props.height], () => session?.update({ ...props }), { deep: true });
  watch(() => props.config, () => session?.update({ ...props }, true), { deep: true });
  onBeforeUnmount(() => { mounted = false; session?.destroy(); session = undefined; });
  return { mount, state, logs, pending, height, run: async () => session?.run() ?? false, stop: () => session?.stop() };
}
