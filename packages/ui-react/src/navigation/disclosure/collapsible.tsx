import { Collapsible } from "@ark-ui/react/collapsible";
import { useLayoutEffect, useRef } from "react";
import { withRef } from "../../shared/react";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireCollapsibleProps } from "./types";

/** @param props - Disclosure header, body and state. @returns A single expandable detail. */
export const QuireCollapsible = /* @__PURE__ */ withRef(function QuireCollapsible(props: QuireCollapsibleProps) {
  const {
    title, description, open, defaultOpen = false, onOpenChange, size = "sm", variant = "outline", triggerVariant = "ghost",
    indicatorPlacement = "end", disabled = false, trigger, children, className, ...root
  } = props;
  const [visible, setVisible] = useControllable(open, defaultOpen, onOpenChange);
  const button = useRef<HTMLButtonElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const plain = variant === "plain";
  const inline = indicatorPlacement === "inline";
  useLayoutEffect(() => {
    const element = content.current;
    if (!visible && element?.contains(element.ownerDocument.activeElement)) button.current?.focus({ preventScroll: true });
  }, [visible]);
  return <Collapsible.Root {...root} open={visible} onOpenChange={details => setVisible(details.open)} disabled={disabled}
    className={cx("qk-collapsible", plain && "qk-collapsible--plain", className)}>
    <Collapsible.Trigger ref={button} disabled={disabled} onClick={event => event.currentTarget.focus({ preventScroll: true })}
      className={cx("qk-collapsible__trigger", "qk-collapsible__trigger--" + size, "qk-collapsible__trigger--" + triggerVariant,
        plain && "qk-collapsible__trigger--plain", inline && "qk-collapsible__trigger--inline")}>
      <span className={cx("qk-collapsible__heading", inline && "qk-collapsible__heading--inline")}>
        {trigger ?? title}
        {description !== undefined && <span className="qk-collapsible__description">{description}</span>}
      </span>
      <Collapsible.Indicator className="qk-collapsible__indicator">
        <QuireIcon name="chevronRight" size={16} />
      </Collapsible.Indicator>
    </Collapsible.Trigger>
    <Collapsible.Content className={cx("qk-collapsible__content", plain && "qk-collapsible__content--plain")}>
      <div ref={content} className={cx("qk-collapsible__content-inner", plain && "qk-collapsible__content-inner--plain")}>
        {children}
      </div>
    </Collapsible.Content>
  </Collapsible.Root>;
});
