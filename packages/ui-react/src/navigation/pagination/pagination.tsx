import { Pagination } from "@ark-ui/react/pagination";
import { defaultControlSize, groupPaginationLayout } from "@quirekit/ui/shared";
import { Fragment } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { PaginationOptions } from "./options";
import type { QuirePaginationProps } from "./types";

/** @param props - Result count, page state and controls. @returns Localized page navigation. */
export const QuirePagination = /* @__PURE__ */ withRef(function QuirePagination(props: QuirePaginationProps) {
  const text = useQuireKitMessages("pagination");
  const {
    label = text.label, previousLabel = text.previous, nextLabel = text.next,
    defaultPage = 1, defaultPageSize = 10, siblingCount = 1, disabled = false, size = defaultControlSize,
    pageSizeOptions = [10, 20, 50, 100], layout = ["previous", "pages", "next"], onPageChange, onPageSizeChange,
    renderSummary, renderRange, previous, next, ellipsis, renderPage, className, ...root
  } = props;
  const groups = groupPaginationLayout(layout);
  const iconSize = size === "xl" ? 20 : 16;
  return <Pagination.Root {...root} defaultPage={defaultPage} defaultPageSize={defaultPageSize} siblingCount={siblingCount}
    data-disabled={disabled ? "" : undefined} className={cx("qk-pagination", "qk-pagination--" + size, className)}
    onPageChange={details => onPageChange?.(details.page, details)}
    onPageSizeChange={details => onPageSizeChange?.(details.pageSize, details)}
    translations={{
      rootLabel: label, firstTriggerLabel: text.first, prevTriggerLabel: previousLabel,
      nextTriggerLabel: nextLabel, lastTriggerLabel: text.last,
      itemLabel: ({ page, totalPages }) => text.page(page, totalPages)
    }}>
    <Pagination.Context>{api => {
      const { page, count, totalPages, pageRange } = api;
      const summary = { page, count, totalPages, start: count ? pageRange.start + 1 : 0, end: pageRange.end };
      const first = disabled || page <= 1;
      const last = disabled || page >= totalPages;
      return groups.map(group => group[0] === "spacer"
        ? <span key="spacer" className="qk-pagination__spacer" aria-hidden="true" />
        : <div key={group.join("-")} className="qk-pagination__controls">
          {group.map(part => {
            switch (part) {
              case "summary":
                return <Fragment key={part}>{renderSummary ? renderSummary(summary)
                  : <span className="qk-pagination__summary">{text.summary(count)}</span>}</Fragment>;
              case "range":
                return <Fragment key={part}>{renderRange ? renderRange(summary)
                  : <span className="qk-pagination__summary qk-steady-value" data-widest={text.range(count, count)}>{text.range(summary.start, summary.end)}</span>}</Fragment>;
              case "first":
                return <Pagination.FirstTrigger key={part} className="qk-pagination__trigger qk-pagination__edge-trigger" disabled={first}>
                  <QuireIcon name="chevronFirst" size={iconSize} />
                </Pagination.FirstTrigger>;
              case "previous":
                return <Pagination.PrevTrigger key={part} className="qk-pagination__trigger" disabled={first}>
                  {previous ?? <QuireIcon name="chevronLeft" size={iconSize} />}
                </Pagination.PrevTrigger>;
              case "pages":
                return <div key={part} className="qk-pagination__controls">
                  {api.pages.map((item, index) => item.type === "page"
                    ? <Pagination.Item key={item.value} type="page" value={item.value} className="qk-pagination__item" disabled={disabled}>
                      {renderPage ? renderPage({ page: item.value, selected: item.value === page }) : item.value}
                    </Pagination.Item>
                    : <Pagination.Ellipsis key={"ellipsis-" + index} index={index} className="qk-pagination__ellipsis">
                      {ellipsis ?? "…"}
                    </Pagination.Ellipsis>)}
                </div>;
              case "compact":
                return <span key={part} className="qk-pagination__compact-label qk-steady-value"
                  data-widest={totalPages + " / " + totalPages}>{page} / {totalPages}</span>;
              case "next":
                return <Pagination.NextTrigger key={part} className="qk-pagination__trigger" disabled={last}>
                  {next ?? <QuireIcon name="chevronRight" size={iconSize} />}
                </Pagination.NextTrigger>;
              case "last":
                return <Pagination.LastTrigger key={part} className="qk-pagination__trigger qk-pagination__edge-trigger" disabled={last}>
                  <QuireIcon name="chevronLast" size={iconSize} />
                </Pagination.LastTrigger>;
              case "pageSize":
              case "jumper":
                return <PaginationOptions key={part} part={part} label={label} size={size} disabled={disabled}
                  pageSizeOptions={pageSizeOptions} />;
              case "spacer":
                return null;
            }
          })}
        </div>);
    }}</Pagination.Context>
  </Pagination.Root>;
});
