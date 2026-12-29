import { useId } from "react";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import type { QuireInspectorProps, QuireInspectorSectionProps } from "./types";
import type { QuireKitInspectorStatus } from "@quirekit/ui/shared";

/** @param props - Named property group. @returns A labelled inspector section. */
export function QuireInspectorSection({ id, title, actions, statusText, description, children, className }: QuireInspectorSectionProps) {
  const generated = useId();
  const root = id ?? generated;
  return <section id={root} className={cx("qk-inspector__section", className)} aria-labelledby={root + "-title"}>
    <header className="qk-inspector__section-header">
      <span className="qk-inspector__section-heading">
        <h3 id={root + "-title"} className="qk-inspector__section-title">{title}</h3>
        {statusText && <span className="qk-inspector__section-status">{statusText}</span>}
      </span>
      {actions && <span className="qk-inspector__section-actions">{actions}</span>}
    </header>
    {description && <p className="qk-inspector__section-description">{description}</p>}
    <div className="qk-inspector__section-body">{children}</div>
  </section>;
}

/** @param props - Property controls and host state. @returns Region with a single prioritized status. */
export function QuireInspector({ id, title, actions, heading, footer, renderStatus, children, size = "md", variant, width = 288,
  hidden, description, errorText, busy, disabled, mixed, busyText, mixedText, disabledReason, className }: QuireInspectorProps) {
  const generated = useId();
  const text = useQuireKitMessages("inspector");
  if (hidden) return null;
  const root = id ?? generated;
  const status: QuireKitInspectorStatus | undefined = errorText !== undefined ? "error" : busy ? "busy"
    : disabled && disabledReason !== undefined ? "disabled" : mixed ? "mixed" : undefined;
  const message = { error: errorText, busy: busyText ?? text.busy, disabled: disabledReason, mixed: mixedText ?? text.mixed };
  return <aside id={root} role="region" aria-labelledby={heading ? undefined : root + "-title"} aria-label={heading ? title : undefined}
    aria-describedby={[description && root + "-description", (status || renderStatus) && root + "-status"].filter(Boolean).join(" ") || undefined}
    aria-busy={busy || undefined} style={{ width }} className={cx("qk-inspector", "qk-inspector--" + size,
      variant === "embedded" && "qk-inspector--embedded", disabled && "qk-inspector--disabled", className)}>
    <header className="qk-inspector__header">
      <div className="qk-inspector__heading">
        {heading ?? <h2 id={root + "-title"} className="qk-inspector__title">{title}</h2>}
        {description && <p id={root + "-description"} className="qk-inspector__description">{description}</p>}
      </div>
      {actions && <span className="qk-inspector__actions">{actions}</span>}
    </header>
    {(status || renderStatus) && <div id={root + "-status"} role={status === "error" ? "alert" : "status"}
      className={cx("qk-inspector__status", status && "qk-inspector__status--" + status)}>
      {status === "busy" && <span aria-hidden="true" className="qk-inspector__busy-indicator" />}
      {renderStatus?.({ status }) ?? (status && message[status])}
    </div>}
    <div className="qk-inspector__body">{typeof children === "function" ? children({ status }) : children}</div>
    {footer && <footer className="qk-inspector__footer">{footer}</footer>}
  </aside>;
}
