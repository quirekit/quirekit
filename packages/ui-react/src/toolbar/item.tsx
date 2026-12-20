import { useContext, useId, useState } from "react";
import { withRef } from "../shared/react";
import { QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "../tooltip/tooltip";
import { MobileToolbar, Orientation } from "./navigation";
import type { QuireToolbarActionProps, QuireToolbarToggleProps } from "./types";

/** @param props - Control and optional pressed state. @returns A single native target for tooltip, keyboard and pointer. */
const Item = /* @__PURE__ */ withRef(function Item({ label, text, type = "button", disabled = false, onActivate, onClick, children, describedBy,
  tooltip, disabledReason, shortcut, className, id, pressed, ...rest }: QuireToolbarActionProps & Pick<QuireToolbarToggleProps, "pressed">) {
  const key = useId();
  const orientation = useContext(Orientation);
  const mobile = useContext(MobileToolbar);
  if (!orientation) throw new Error("Toolbar controls require a QuireToolbar");
  const control = <button {...rest} type={type} id={id ?? key} aria-label={label} aria-disabled={disabled || undefined}
    aria-describedby={describedBy ?? rest["aria-describedby"]} aria-pressed={pressed}
    data-qk-toolbar-item={key} tabIndex={-1} data-kind={pressed === undefined ? "action" : "toggle"}
    data-state={pressed === undefined ? undefined : pressed === false ? "off" : "on"}
    data-mixed={pressed === "mixed" ? "" : undefined}
    className={["qk-toolbar__item", text === undefined && "qk-toolbar__icon-button", className].filter(Boolean).join(" ")}
    onClick={event => {
      if (disabled) { event.preventDefault(); return; }
      onClick?.(event);
      if (!event.defaultPrevented) onActivate?.(event);
    }}>
    {children != null && <span className="qk-toolbar__icon" aria-hidden="true">{children}</span>}
    {text !== undefined && <span className="qk-toolbar__label">{text}</span>}
  </button>;
  if (tooltip === false) return control;
  return <QuireTooltipRoot triggerId={id ?? key} placement="bottom" disabled={mobile}>
    <QuireTooltipTrigger asChild>{control}</QuireTooltipTrigger>
    <QuireTooltipContent content={tooltip ?? label} subjectDisabled={disabled}
      {...(disabledReason && { disabledReason })} {...(shortcut && { shortcut })} />
  </QuireTooltipRoot>;
});

/** @param props - Label and activation policy. @returns A toolbar action. */
export const QuireToolbarAction = /* @__PURE__ */ withRef(function QuireToolbarAction(props: QuireToolbarActionProps) {
  return <Item {...props} />;
});

/** @param props - Controlled or initial pressed state. @returns A toolbar toggle. */
export const QuireToolbarToggle = /* @__PURE__ */ withRef(function QuireToolbarToggle({ pressed, defaultPressed = false, onPressedChange, onActivate, ...rest }: QuireToolbarToggleProps) {
  const [local, setLocal] = useState(defaultPressed);
  const value = pressed ?? local;
  return <Item {...rest} pressed={value} onActivate={event => {
    const next = value !== true;
    if (pressed === undefined) setLocal(next);
    onPressedChange?.(next);
    onActivate?.(next, event);
  }} />;
});
