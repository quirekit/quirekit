import { createElement, useId, type ReactNode } from "react";
import type { QuireKitCardProps } from "@quirekit/ui/shared";
import { withRef } from "../shared/react";
import { cx } from "../shared/classes";
import { QuireTypography } from "./typography";
import type { QuireCardProps } from "./types";

/** @param node - Optional region content. @returns Whether to render the region, including a numeric zero. */
function present(node: ReactNode): boolean {
  return node != null && typeof node !== "boolean" && node !== "";
}

/** @param props - Card hierarchy and optional sections. @returns A semantic card with dividers only between populated regions. */
export const QuireCard = /* @__PURE__ */ withRef(function QuireCard<Tag extends NonNullable<QuireKitCardProps["as"]> = "div">({
  as, titleAs = "h3", variant = "outline", density = "comfortable", divided = false,
  header, title, description, trailing, children, footer, className, ...native
}: QuireCardProps<Tag>) {
  const titleId = "qk-card-" + useId() + "-title";
  const named = as && as !== "div" && !present(header) && present(title);
  const copy = present(title) || present(description);
  const hasHeader = present(header) || copy || present(trailing);
  const hasBody = present(children);
  const border = divided && "qk-card__section--divided";
  return createElement(as ?? "div", {
    ...native, className: cx("qk-card", "qk-card--" + variant, "qk-card--" + density, className),
    "aria-labelledby": native["aria-labelledby"] ?? (named && !native["aria-label"] ? titleId : undefined)
  }, <>
    {hasHeader && <div className="qk-card__section qk-card__header" data-part="header">
      {present(header) ? header : <>
        {copy && <div className="qk-card__copy">
          {present(title) && <QuireTypography as={titleAs} variant="heading" id={titleId} className="qk-card__title">{title}</QuireTypography>}
          {present(description) && <QuireTypography as="div" variant="compact" className="qk-card__description">{description}</QuireTypography>}
        </div>}
        {present(trailing) && <div className="qk-card__trailing">{trailing}</div>}
      </>}
    </div>}
    {hasBody && <div className={cx("qk-card__section qk-card__body", hasHeader && border)} data-part="body">{children}</div>}
    {present(footer) && <div className={cx("qk-card__section qk-card__footer", (hasHeader || hasBody) && border)} data-part="footer">{footer}</div>}
  </>);
});
