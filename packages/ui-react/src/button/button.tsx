import { ark } from "@ark-ui/react/factory";
import { buttonPresentation } from "@quirekit/ui/shared";
import { withRef } from "../shared/react";
import type { QuireButtonProps, QuireIconButtonProps } from "./types";

/** @returns A decorative indicator while the native button is disabled. */
function Spinner() {
  return <svg className="qk-button__spinner" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
    <path d="M20 12a8 8 0 0 1-8 8" /><path d="M4 12a8 8 0 0 1 8-8" opacity=".35" />
  </svg>;
}

/** @param props - Label, optional icons and native button attributes. @returns A themed button. */
export const QuireButton = /* @__PURE__ */ withRef(function QuireButton({ size, color, variant, layout, block, disabled, busy, leading, trailing,
  type = "button", className, children, ...rest }: QuireButtonProps) {
  const view = buttonPresentation({ size, color, variant, layout, block, disabled, busy });
  // Composed triggers own the scope, part and state used to restore focus.
  return <ark.button {...view.attributes} {...rest} type={type} className={[view.className, className].filter(Boolean).join(" ")}>
    {(busy || leading != null) && <span className={view.iconClass} aria-hidden="true" data-slot="leading">
      {busy ? <Spinner /> : leading}
    </span>}
    {layout === "content" ? children : <span className="qk-button__label" data-slot="label">{children}</span>}
    {trailing != null && <span className={view.trailingClass} aria-hidden="true" data-slot="trailing">{trailing}</span>}
  </ark.button>;
});

/** @param props - Accessible label, icon and native attributes. @returns A standalone or inline icon button. */
export const QuireIconButton = /* @__PURE__ */ withRef(function QuireIconButton({ label, size, color, variant, shape = "rounded", inline, disabled, busy,
  type = "button", className, children, ...rest }: QuireIconButtonProps) {
  const view = buttonPresentation({ size, color, variant, shape, inline, disabled, busy });
  return <ark.button {...view.attributes} {...rest} type={type} aria-label={label}
    className={[view.className, className].filter(Boolean).join(" ")}>
    <span className={view.iconClass} aria-hidden="true" data-slot="icon">{busy ? <Spinner /> : children}</span>
  </ark.button>;
});
