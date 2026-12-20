import { Accordion } from "@ark-ui/react/accordion";
import { withRef } from "../../shared/react";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { QuireAccordionProps } from "./types";

/** @param props - Sections and expansion policy. @returns A labelled accordion. */
export const QuireAccordion = /* @__PURE__ */ withRef(function QuireAccordion(props: QuireAccordionProps) {
  const {
    label, items, onValueChange, orientation = "vertical", size = "sm", variant = "outline",
    renderTrigger, renderIndicator, renderContent, className, ...root
  } = props;
  const plain = variant === "plain";
  return <Accordion.Root {...root} aria-label={label} orientation={orientation} onValueChange={details => onValueChange?.(details.value)}
    className={cx("qk-accordion", "qk-accordion--" + orientation,
      variant === "divided" && "qk-accordion--divided", plain && "qk-accordion--plain", className)}>
    {items.map(item => <Accordion.Item key={item.value} value={item.value} disabled={item.disabled} role={root.role === "list" ? "listitem" : undefined}
      className={cx("qk-accordion__item", plain && "qk-accordion__item--plain")}>
      <Accordion.ItemContext>{({ expanded }) => <>
        <Accordion.ItemTrigger className={"qk-accordion__trigger qk-accordion__trigger--" + size}>
          <span className="qk-accordion__heading">
            {renderTrigger ? renderTrigger(item, expanded) : <>
              <span className="qk-accordion__title">{item.title}</span>
              {item.description !== undefined && <span className="qk-accordion__description">{item.description}</span>}
            </>}
          </span>
          <Accordion.ItemIndicator className="qk-accordion__indicator">
            {renderIndicator ? renderIndicator(item, expanded) : <QuireIcon name="chevronRight" size={16} />}
          </Accordion.ItemIndicator>
        </Accordion.ItemTrigger>
        <Accordion.ItemContent className="qk-accordion__content">
          <div className="qk-accordion__content-inner">{renderContent ? renderContent(item, expanded) : item.content}</div>
        </Accordion.ItemContent>
      </>}</Accordion.ItemContext>
    </Accordion.Item>)}
  </Accordion.Root>;
});
