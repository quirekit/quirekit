import { timelineIcons } from "@quirekit/ui/shared";
import type { CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { QuireTimelineProps } from "./types";

/** @param props - Event sequence and presentation. @returns A chronological list retaining each original event index. */
export const QuireTimeline = /* @__PURE__ */ withRef(function QuireTimeline({ items, reverse = false, density = "regular", timePosition = "inline", timeWidth = "9em",
  label, renderIndicator, renderTime, renderTitle, renderDescription, renderContent, empty, className, style,
  ...rest }: QuireTimelineProps) {
  const text = useQuireKitMessages("timeline");
  const records = items.map((item, index) => ({ item, index }));
  if (reverse) records.reverse();
  return <div {...rest} className={cx("qk-timeline", className)} data-density={density} data-time-position={timePosition}
    style={{ "--qk-timeline-time-width": timeWidth, ...style } as CSSProperties}>
    {records.length > 0 ? <ol className="qk-timeline__list" role="list" aria-label={label ?? text.label}>
      {records.map(context => {
        const { item } = context;
        const status = item.status ?? "neutral";
        const icon = item.icon ?? timelineIcons[status];
        const statusText = item.statusLabel ?? (item.status ? text.status[item.status] : undefined);
        const hasTime = Boolean(item.time || renderTime);
        const Time = item.dateTime ? "time" : "div";
        return <li key={item.key} className="qk-timeline__item" data-key={item.key}
          data-indicator={renderIndicator ? "custom" : icon ? "icon" : "dot"} data-status={status} data-has-time={hasTime || undefined}>
          <div className="qk-timeline__rail" aria-hidden="true">
            <span className="qk-timeline__indicator">
              {renderIndicator ? renderIndicator(context) : icon ? <QuireIcon name={icon} size={16} />
                : <svg className="qk-timeline__dot" viewBox="0 0 8 8" fill="none" focusable="false">
                  <circle cx="4" cy="4" r="3.25" stroke="currentColor" strokeWidth="1.5" />
                </svg>}
            </span>
            <span className="qk-timeline__connector" />
          </div>
          {hasTime && <Time className="qk-timeline__time" dateTime={item.dateTime || undefined}>
            {renderTime ? renderTime(context) : item.time}
          </Time>}
          <div className="qk-timeline__body">
            <div className="qk-timeline__heading">
              <div className="qk-timeline__title">{renderTitle ? renderTitle(context) : item.title}</div>
              {statusText && <span className="qk-timeline__status">{statusText}</span>}
            </div>
            {(item.description || renderDescription) && <div className="qk-timeline__description">
              {renderDescription ? renderDescription(context) : item.description}
            </div>}
            {renderContent && <div className="qk-timeline__content">{renderContent(context)}</div>}
          </div>
        </li>;
      })}
    </ol> : <div className="qk-timeline__empty">{empty ?? text.empty}</div>}
  </div>;
});
