import type { QuireKitMenuEntry } from "../../menu";
import type { QuireKitChatMessageActionsProps } from "./types";

/**
 * @param props - Host action timing, message state and pointer reveal policy.
 * @returns Commands visible now and the shared placement rules for message footers and local action rows.
 */
export function chatActionPresentation({ actions = [], state = "complete", visibility = "always",
  latest = true }: QuireKitChatMessageActionsProps) {
  const active = state === "pending" || state === "streaming";
  const available = actions.filter(action => action.when === "always" || (action.when === "active" ? active : !active));
  const inline = available.filter(action => action.placement !== "more" || action.pressed !== undefined);
  const essential = available.some(action => action.when === "always" || action.when === "active") || state === "error";
  const reveal = !essential && (visibility === "hover" || (visibility === "auto" && !latest));
  const more: QuireKitMenuEntry[] = available.filter(action => action.placement === "more" && action.pressed === undefined).map(action => ({
    value: action.id, label: action.label, disabled: !!(action.disabled || action.busy),
    ...(action.icon ? { icon: action.icon } : {}), ...(action.danger ? { tone: "danger" as const } : {})
  }));
  return { active, available, inline, reveal, more };
}
