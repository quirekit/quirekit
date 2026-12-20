import { withRef } from "../shared/react";
import { cx } from "../shared/classes";
import type { QuireCandidateListProps } from "./types";

/** @param props - Host-owned focus and active option. @returns A pointer-selectable suggestion list. */
export const QuireCandidateList = /* @__PURE__ */ withRef(function QuireCandidateList({ id, label, items, embedded, activeKey, onSelect, className, ...rest }: QuireCandidateListProps) {
  return <div {...rest} id={id} className={cx("qk-candidate-list", className)} data-embedded={embedded || undefined} role="listbox" aria-label={label}>
    {items.map((item, index) => <div key={item.key} id={id + "-item-" + index}
      className="qk-candidate-list__item" role="option" aria-label={item.label} aria-description={item.description}
      aria-selected={item.key === activeKey}
      aria-disabled={item.disabled || undefined} data-active={item.key === activeKey || undefined}
      onPointerDown={event => event.preventDefault()}
      onClick={event => { if (!item.disabled && !event.defaultPrevented) onSelect?.(item.key); }}>
      <span className="qk-candidate-list__label">{item.label}</span>
      {item.description && <span className="qk-candidate-list__description" title={item.description}>{item.description}</span>}
    </div>)}
  </div>;
});
