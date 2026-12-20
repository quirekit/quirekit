import { ark } from "@ark-ui/react/factory";
import { useId } from "react";
import { withRef } from "../../shared/react";
import { QuireTypography } from "../../layout";
import { cx } from "../../shared/classes";
import { Illustration, renderFeedback } from "./illustration";
import type { QuireEmptyStateProps } from "./types";

/** @param props - Introductory copy, actions and optional scene. @returns A named empty surface. */
export const QuireEmptyState = /* @__PURE__ */ withRef(function QuireEmptyState({ title, description, label, headingLevel, size = "md", scene = "data",
  illustrated = false, illustration, actions, id, className, ...rest }: QuireEmptyStateProps) {
  const instance = useId();
  const rootId = id ?? "qk-empty-state-" + instance;
  const titleId = rootId + "-title";
  const descriptionId = rootId + "-description";
  const accessibleLabel = label?.trim() || undefined;
  const context = { size, scene };
  return <ark.div {...rest} id={rootId} role="group" data-scene={scene} aria-label={accessibleLabel}
    aria-labelledby={accessibleLabel ? undefined : title ? titleId : description ? descriptionId : undefined}
    aria-describedby={(accessibleLabel || title) && description ? descriptionId : undefined}
    className={cx("qk-empty-state", "qk-empty-state--" + size, className)}>
    {(illustration != null || illustrated) && <div aria-hidden="true"
      className={"qk-empty-state__illustration qk-empty-state__illustration--" + (illustration != null ? "" : "art-") + size}>
      {illustration != null ? renderFeedback(illustration, context)
        : <Illustration className="qk-empty-state__art" scene={scene} />}
    </div>}
    {(title || description) && <div className="qk-empty-state__copy">
      {title && <QuireTypography as={headingLevel ? `h${headingLevel}` : "p"} id={titleId}
        className={"qk-empty-state__title qk-empty-state__title--" + size}>
        {renderFeedback(title, context)}
      </QuireTypography>}
      {description && <QuireTypography id={descriptionId}
        className={"qk-empty-state__description qk-empty-state__description--" + size}>
        {renderFeedback(description, context)}
      </QuireTypography>}
    </div>}
    {actions != null && <div className="qk-empty-state__actions">{renderFeedback(actions, context)}</div>}
  </ark.div>;
});
