import { resultIcons } from "@quirekit/ui/shared";
import { useId } from "react";
import { withRef } from "../../shared/react";
import { QuireTypography } from "../../layout";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { Illustration, renderFeedback } from "./illustration";
import type { QuireResultProps } from "./types";

/** @param props - Outcome, supporting copy and host actions. @returns A named result group. */
export const QuireResult = /* @__PURE__ */ withRef(function QuireResult({ status = "info", size = "sm", titleAs = "h3", title, description, label,
  icon = resultIcons[status], illustrated = false, illustration, children, actions, className, ...rest }: QuireResultProps) {
  const id = "qk-result-" + useId();
  const accessibleLabel = label?.trim() || undefined;
  const context = { status, size };
  return <div {...rest} role="group" aria-label={accessibleLabel}
    aria-labelledby={accessibleLabel ? undefined : id + "-title"}
    aria-describedby={description ? id + "-description" : undefined} data-status={status}
    className={cx("qk-result", "qk-result--" + size, "qk-result--" + status, className)}>
    {(illustration != null || illustrated || icon) && <div className="qk-result__visual" aria-hidden="true">
      {illustration != null || illustrated
        ? <div className={"qk-result__illustration qk-result__illustration--" + size}>
          {illustration != null ? renderFeedback(illustration, context)
            : <Illustration className="qk-result__art" scene={status} />}
        </div>
        : typeof icon === "string"
          ? <span className={"qk-result__icon qk-result__icon--" + size}>
            <QuireIcon name={icon} size={size === "sm" ? 20 : 24} />
          </span>
          : renderFeedback(icon, context)}
    </div>}
    <div className="qk-result__copy">
      <QuireTypography as={titleAs} variant={size === "sm" ? "heading" : "sectionTitle"}
        id={id + "-title"} className={"qk-result__title qk-result__title--" + size}>
        {renderFeedback(title, context)}
      </QuireTypography>
      {description && <QuireTypography as="div" variant="body" id={id + "-description"} className="qk-result__description">
        {renderFeedback(description, context)}
      </QuireTypography>}
    </div>
    {children != null && <div className="qk-result__content">{renderFeedback(children, context)}</div>}
    {actions != null && <div className="qk-result__actions">{renderFeedback(actions, context)}</div>}
  </div>;
});
