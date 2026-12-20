import { ColorPicker, useColorPickerContext } from "@ark-ui/react/color-picker";
import { createContext, useContext, useId, type ReactElement, type ReactNode } from "react";
import { withRef } from "../shared/react";
import { QuireMenu } from "../menu";
import { QuirePopoverRoot, QuirePopoverTrigger } from "../popover/popover";
import { QuireIcon } from "../providers/icon";
import { QuireTooltipRoot, QuireTooltipContent, QuireTooltipTrigger } from "../tooltip/tooltip";
import { useControllable } from "../shared/state";
import { cx } from "../shared/classes";
import { MobileToolbar, Orientation } from "./navigation";
import type { QuireToolbarSelectorProps, QuireToolbarDisclosureProps, QuireToolbarColorPickerDisclosureProps,
  QuireToolbarFieldProps, QuireToolbarSplitButtonProps } from "./types";

const SplitDisabled = createContext(false);

/** @param props - Accessible label, shortcut and actual native trigger. @returns A tooltip which does not replace the focused node when suppressed. */
function Hint({ label, tooltip, disabled, disabledReason, shortcut, suppressed, children, triggerId, rich }: {
  label: string; tooltip?: string | false | undefined; disabled?: boolean | undefined; disabledReason?: string | undefined;
  shortcut?: readonly string[] | undefined; suppressed?: boolean | undefined; children: ReactElement;
  triggerId?: string | undefined; rich?: ReactNode;
}) {
  const mobile = useContext(MobileToolbar);
  if (tooltip === false) return children;
  return <QuireTooltipRoot placement="bottom" disabled={mobile || !!suppressed} {...(triggerId && { triggerId })}>
    <QuireTooltipTrigger asChild>{children}</QuireTooltipTrigger>
    <QuireTooltipContent content={tooltip ?? label} subjectDisabled={!!disabled}
      {...(shortcut && { shortcut })} {...(disabledReason && { disabledReason })}>{rich}</QuireTooltipContent>
  </QuireTooltipRoot>;
}

/** @param props - Field and tooltip settings. @returns Embedded control preserving its own keyboard model. */
export function QuireToolbarField({ label, tooltip, disabled, disabledReason, expanded, className, width, style, children, ...rest }: QuireToolbarFieldProps) {
  return <Hint {...{ label, tooltip, disabled, disabledReason }} suppressed={expanded}>
    <div {...rest} className={cx("qk-toolbar__field", className)} style={{ width, ...style }}>
      {typeof children === "function" ? children({ size: "sm" }) : children}
    </div>
  </Hint>;
}

/** @returns Stable identity in the toolbar's roving focus model. */
function useItem() {
  const id = useId();
  if (!useContext(Orientation)) throw new Error("Toolbar controls require a QuireToolbar");
  return id;
}

/** @param props - Roving trigger state. @returns A disclosure button or a labelled selector. */
const Disclosure = /* @__PURE__ */ withRef(function Disclosure({ selector, label, text, indicator = selector, popup = "menu", controls, disabled, expanded,
  defaultExpanded = false, onExpandedChange, onActivate, toggleOnClick = true, children, shortcut, tooltip, describedBy,
  disabledReason, className, type = "button", onClick, onKeyDown, onClickCapture, ...attrs }: QuireToolbarDisclosureProps & { selector?: boolean }) {
  const key = useItem();
  const [open, change] = useControllable(expanded, defaultExpanded, onExpandedChange);
  const blocked = useContext(SplitDisabled) || disabled;
  return <Hint {...{ label, tooltip, shortcut, disabledReason }} disabled={blocked} suppressed={open && !!popup} triggerId={attrs.id ?? key}>
    <button {...attrs} id={attrs.id ?? key} type={type} title={undefined} aria-label={label} tabIndex={-1}
      aria-controls={controls ?? attrs["aria-controls"]} aria-describedby={describedBy ?? attrs["aria-describedby"]}
      aria-expanded={open} aria-haspopup={popup || undefined} aria-disabled={blocked || undefined}
      data-qk-toolbar-item={key} data-kind={selector ? "selector" : "disclosure"} data-state={open ? "open" : "closed"}
      className={cx("qk-toolbar__item", text == null && !indicator && "qk-toolbar__icon-button", text != null && "qk-toolbar__disclosure",
        selector && "min-w-0", className)} onClickCapture={e => {
        if (blocked) { e.preventDefault(); e.stopPropagation(); return; }
        onClickCapture?.(e);
      }} onClick={e => {
        if (blocked) return;
        onClick?.(e);
        if (!toggleOnClick || e.defaultPrevented) return;
        change(!open); onActivate?.(!open, e);
      }} onKeyDown={e => {
        if (blocked) return;
        onKeyDown?.(e);
        if (e.defaultPrevented || e.key !== "ArrowDown" || !popup) return;
        e.preventDefault();
        if (!open) { change(true); onActivate?.(true, e); }
      }}>
      {children != null && <span className="qk-toolbar__icon" aria-hidden="true">{children}</span>}
      {text != null && <span className="qk-toolbar__label">{text}</span>}
      {indicator && <span className="qk-toolbar__indicator" aria-hidden="true">{indicator === true ? <QuireIcon name="chevronDown" /> : indicator}</span>}
    </button>
  </Hint>;
});

/** @param props - Popup trigger. @returns Roving disclosure. */
export const QuireToolbarDisclosure = /* @__PURE__ */ withRef(function QuireToolbarDisclosure(props: QuireToolbarDisclosureProps) { return <Disclosure {...props} />; });

/** @param props - Current selection and popup state. @returns Selector with indicator. */
export const QuireToolbarSelector = /* @__PURE__ */ withRef(function QuireToolbarSelector(props: QuireToolbarSelectorProps) { return <Disclosure {...props} selector />; });

/** @param props - Color machine trigger. @returns One tab stop bound to the nearest picker. */
export const QuireToolbarColorPickerDisclosure = /* @__PURE__ */ withRef(function QuireToolbarColorPickerDisclosure({ label, disabled, tooltip, shortcut, describedBy, disabledReason,
  children, className, onClickCapture, ...attrs }: QuireToolbarColorPickerDisclosureProps) {
  const key = useItem();
  const picker = useColorPickerContext();
  const blocked = useContext(SplitDisabled) || !!disabled || !!picker.getTriggerProps().disabled;
  return <Hint triggerId={picker.getTriggerProps().id} suppressed={picker.open} disabled={blocked}
    {...{ tooltip, label, shortcut, disabledReason }}>
    <ColorPicker.Trigger {...attrs} title={undefined} type="button" className={cx("qk-toolbar__item qk-toolbar__icon-button", className)}
      aria-label={label} aria-describedby={describedBy} aria-disabled={blocked || undefined} tabIndex={-1}
      data-qk-toolbar-item={key} data-kind="color-picker-disclosure" onClickCapture={e => {
        if (blocked) { e.preventDefault(); e.stopPropagation(); }
        else onClickCapture?.(e);
      }}>
      <span className="qk-toolbar__icon" aria-hidden="true">{children}</span>
    </ColorPicker.Trigger>
  </Hint>;
});

/** @param props - Independent action and popup permissions. @returns A labelled pair of separately focusable controls. */
export function QuireToolbarSplitButton({ label, actionLabel, disclosureLabel, text, disabled, actionDisabled, disclosureDisabled,
  actionTooltip, disclosureTooltip, disabledReason, pressed, type = "button", overlay = "custom", popup = "menu", controls,
  actionDescribedBy, disclosureDescribedBy, expanded, defaultExpanded = false, onExpandedChange, onAction, onDisclosure, indicator,
  disclosure, overlayContent, children, className, renderActionTooltip, ...attrs }: QuireToolbarSplitButtonProps) {
  const key = useItem();
  const [open, change] = useControllable(expanded, defaultExpanded, onExpandedChange);
  const blocked = !!(disabled || actionDisabled), locked = !!(disabled || disclosureDisabled);
  const trigger = <QuireToolbarDisclosure className="qk-toolbar__split-disclosure" label={disclosureLabel}
    tooltip={disclosureTooltip} disabledReason={disabledReason} disabled={locked} controls={controls} describedBy={disclosureDescribedBy}
    popup={overlay === "popover" ? "dialog" : popup} expanded={open} onExpandedChange={change} toggleOnClick={overlay === "custom"}
    onActivate={next => onDisclosure?.(next)}>{indicator ?? <QuireIcon name="chevronDown" />}</QuireToolbarDisclosure>;
  return <div {...attrs} role="group" aria-label={label} className={cx("qk-toolbar__split", className)} data-kind="split-button"
    data-state={open ? "open" : "closed"} data-pressed={pressed ? "" : undefined}>
    <Hint triggerId={key} label={actionLabel} tooltip={actionTooltip} disabledReason={disabledReason}
      disabled={blocked} suppressed={open} rich={renderActionTooltip?.()}>
      <button type={type} id={key} aria-label={actionLabel} aria-pressed={pressed} aria-disabled={blocked || undefined}
        aria-describedby={actionDescribedBy} className={cx("qk-toolbar__item qk-toolbar__split-target", text == null && "qk-toolbar__split-target--icon")}
        data-state={pressed ? "on" : "off"} data-mixed={pressed === "mixed" ? "" : undefined} tabIndex={-1}
        data-qk-toolbar-item={key} data-part="action" onClick={e => { if (blocked) e.preventDefault(); else onAction?.(e); }}>
        {children != null && <span className="qk-toolbar__icon">{children}</span>}
        {text != null && <span className="qk-toolbar__label">{text}</span>}
      </button>
    </Hint>
    <SplitDisabled.Provider value={locked}>
      {disclosure ?? (overlay === "menu" ? <QuireMenu open={open} ariaLabel={disclosureLabel} onOpenChange={change} trigger={trigger}>
        {overlayContent}</QuireMenu> : overlay === "popover" ? <QuirePopoverRoot open={open} onOpenChange={change}>
        <QuirePopoverTrigger asChild>{trigger}</QuirePopoverTrigger>{overlayContent}
      </QuirePopoverRoot> : trigger)}
    </SplitDisabled.Provider>
  </div>;
}
