import { useId } from "react";
import { withRef } from "../shared/react";
import { QuireIconButton } from "../button/button";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import type { QuireProseContainerProps } from "./types";

/** @param props - Section title, tone and disclosure state. @returns A named section that keeps its children mounted when collapsed. */
export const QuireProseContainer = /* @__PURE__ */ withRef(function QuireProseContainer({ title, tone = "neutral", collapsible = false, open, defaultOpen = true,
  onOpenChange, children, className, ...native }: QuireProseContainerProps) {
  const id = useId();
  const messages = useQuireKitMessages("prose");
  const [expanded, change] = useControllable(open, defaultOpen, onOpenChange);
  return <section {...native} className={cx("qk-prose-container", className)} data-tone={tone}>
    <div className="qk-prose-container__header">
      {collapsible && <QuireIconButton size="sm" variant="ghost" data-qk-not-prose=""
        label={expanded ? messages.collapse(title) : messages.expand(title)} aria-expanded={expanded}
        aria-controls={id} onClick={() => change(!expanded)}>
        <QuireIcon name={expanded ? "chevronDown" : "chevronRight"} />
      </QuireIconButton>}
      <span>{title}</span>
    </div>
    <div id={id} className="qk-prose-container__body" hidden={collapsible && !expanded}>{children}</div>
  </section>;
});
