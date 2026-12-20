import { splitPresenceProps } from "@ark-ui/react/presence";
import { Tooltip, useTooltip } from "@ark-ui/react/tooltip";
import { chordText, defaultTooltipCloseDelay, defaultTooltipOpenDelay, forwardTooltipFocus, keyLabel, resolveTooltipContent } from "@quirekit/ui/shared";
import { useContext, useLayoutEffect, useRef } from "react";
import { Overlay } from "../providers/context";
import { ThemePortal } from "../providers/portal";
import type { QuireTooltipRootProps, QuireTooltipContentProps } from "./types";

/** @param props - Visibility policy and anchor. @returns A hover and keyboard tooltip machine. */
export function QuireTooltipRoot({ onOpenChange, triggerId, ariaLabel, placement = "top", gutter = 6,
  positioning, children, ...props }: QuireTooltipRootProps) {
  const { strategy } = useContext(Overlay);
  const [presence, rest] = splitPresenceProps(props);
  const pending = useRef<(() => void) | undefined>(undefined);
  const api = useTooltip({
    closeOnClick: true, closeOnPointerDown: true, closeOnScroll: true, closeOnEscape: true,
    openDelay: defaultTooltipOpenDelay, closeDelay: defaultTooltipCloseDelay, ...rest,
    ...(ariaLabel && { "aria-label": ariaLabel }), ...(triggerId && { ids: { ...rest.ids, trigger: triggerId } }),
    positioning: { placement, gutter, flip: true, slide: true, hideWhenDetached: true, ...(strategy && { strategy }), ...positioning },
    onOpenChange: ({ open }) => onOpenChange?.(open)
  });
  useLayoutEffect(() => () => pending.current?.(), [rest.disabled, rest.open, rest.closeOnScroll]);
  // Delay only keyboard reveal. Ark still owns pointer opening and dismissal on subsequent scrolling.
  const getTriggerProps: typeof api.getTriggerProps = options => {
    const bindings = api.getTriggerProps(options);
    const focus = bindings.onFocus;
    if (!focus || rest.disabled || rest.closeOnScroll === false) return bindings;
    return { ...bindings, onFocus(event) {
      pending.current?.();
      pending.current = forwardTooltipFocus(event.nativeEvent, () => focus(event));
    } };
  };
  return <Tooltip.RootProvider lazyMount unmountOnExit {...presence} value={{ ...api, getTriggerProps }}>
    {children}
  </Tooltip.RootProvider>;
}

export const QuireTooltipTrigger = Tooltip.Trigger;

/** @param props - Explanation, disabled reason and shortcut. @returns A themed tooltip or no content. */
export function QuireTooltipContent({ content, disabledReason, subjectDisabled = false, shortcut, children, showArrow = true,
  portalled = true, portalTarget, className, ...rest }: QuireTooltipContentProps) {
  const text = resolveTooltipContent({ subjectDisabled, ...(content !== undefined && { content }),
    ...(disabledReason !== undefined && { disabledReason }) });
  if (children == null && !text) return null;
  return <ThemePortal portalled={portalled} {...(portalTarget && { portalTarget })}>
    <Tooltip.Positioner className="qk-tooltip__positioner">
      <Tooltip.Content {...rest} className={["qk-tooltip__content", className].filter(Boolean).join(" ")}>
        {showArrow && <Tooltip.Arrow className="qk-tooltip__arrow"><Tooltip.ArrowTip className="qk-tooltip__arrow-tip" /></Tooltip.Arrow>}
        {children ?? <>{text}{!!shortcut?.length && !(subjectDisabled && disabledReason) &&
          <kbd className="qk-tooltip__shortcut" aria-label={keyLabel(shortcut)}>{chordText(shortcut)}</kbd>}</>}
      </Tooltip.Content>
    </Tooltip.Positioner>
  </ThemePortal>;
}
