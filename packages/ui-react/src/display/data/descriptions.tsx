import { useId, type CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import type { QuireDescriptionsProps } from "./types";

/** @param props - Ordered terms, heading and layout. @returns A native labelled description list. */
export const QuireDescriptions = /* @__PURE__ */ withRef(function QuireDescriptions({ items, title, titleAs: Heading = "h3", label, trailing, columns = 2,
  orientation = "horizontal", variant = "plain", density = "regular", labelWidth = "8em", emptyValue = "—",
  renderLabel, renderValue, className, ...rest }: QuireDescriptionsProps) {
  const id = "qk-descriptions-" + useId() + "-title";
  return <div {...rest} className={cx("qk-descriptions", className)} data-qk-not-prose="">
    {(title || trailing != null) && <div className="qk-descriptions__header">
      {title && <Heading id={id} className="qk-descriptions__title">{title}</Heading>}
      {trailing != null && <div className="qk-descriptions__trailing">{trailing}</div>}
    </div>}
    <dl className="qk-descriptions__list" data-columns={columns} data-orientation={orientation} data-variant={variant}
      data-density={density} style={{ "--qk-descriptions-label-width": labelWidth } as CSSProperties}
      aria-labelledby={title ? id : undefined} aria-label={title ? undefined : label}>
      {items.map((item, index) => <div key={item.key} className="qk-descriptions__item" data-key={item.key}
        style={{ gridColumn: item.span === "full" ? "1 / -1" : `span var(--qk-descriptions-span-${item.span ?? 1})` }}>
        <dt className="qk-descriptions__label">{renderLabel ? renderLabel({ item, index }) : item.label}</dt>
        <dd className="qk-descriptions__value">
          {renderValue ? renderValue({ item, index }) : item.value === "" || item.value == null ? emptyValue : item.value}
        </dd>
      </div>)}
    </dl>
  </div>;
});
