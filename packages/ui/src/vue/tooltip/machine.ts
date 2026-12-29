import { DEFAULT_ENVIRONMENT, useEnvironmentContext } from "@ark-ui/vue/environment";
import { DEFAULT_LOCALE, useLocaleContext } from "@ark-ui/vue/locale";
import type { TooltipRootProps, UseTooltipReturn } from "@ark-ui/vue/tooltip";
import { connect, machine, type OpenChangeDetails } from "@zag-js/tooltip";
import { normalizeProps, useMachine } from "@zag-js/vue";
import { computed, useId, type ComputedRef } from "vue";

const effects = machine.implementations!.effects!;
const trackStore = effects.trackStore!;

/**
 * Tooltip machine whose page-wide store subscription always ends with its component. The original subscribes one
 * microtask after mounting, so a tooltip removed in the same update (a toolbar folding while it mounts) would
 * subscribe after its cleanup and keep its whole component tree alive.
 */
export const tooltipMachine: typeof machine = {
  ...machine,
  implementations: {
    ...machine.implementations,
    effects: {
      ...effects,
      /** @param params - Machine parameters. @returns Cleanup that also covers a subscription still queued. */
      trackStore(params) {
        const stop = trackStore(params) as () => void;
        return () => { stop(); queueMicrotask(stop); };
      }
    }
  }
};

/**
 * Runs the tooltip machine for one root.
 * @param props - Current machine options.
 * @param changed - Receives each open state change.
 * @returns API shared with the trigger and content through Ark's root provider.
 */
export function useQuireTooltip(props: ComputedRef<TooltipRootProps>, changed: (details: OpenChangeDetails) => void): UseTooltipReturn {
  const id = useId(), environment = useEnvironmentContext(DEFAULT_ENVIRONMENT), locale = useLocaleContext(DEFAULT_LOCALE);
  const service = useMachine(tooltipMachine, computed(() => ({
    id, dir: locale.value.dir, getRootNode: environment.value.getRootNode, ...props.value, onOpenChange: changed
  })));
  return computed(() => connect(service, normalizeProps));
}
