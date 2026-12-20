import { formatStatistic } from "@quirekit/ui/shared";
import { Fragment, useMemo } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitLocale, useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { QuireSkeleton } from "../status/loading";
import type { QuireStatisticProps } from "./types";

/** @param props - Measurement, state and formatting. @returns A named quantity or a localized placeholder. */
export const QuireStatistic = /* @__PURE__ */ withRef(function QuireStatistic({ title, value, reserveValue, formatOptions, prefix, suffix, description, size = "md", loading = false,
  emptyValue = "—", renderValue, className, ...rest }: QuireStatisticProps) {
  const text = useQuireKitMessages("statistic");
  const locale = useQuireKitLocale();
  const measurement = useMemo(() => loading ? undefined : formatStatistic(value, locale, formatOptions, reserveValue),
    [loading, value, locale, formatOptions, reserveValue]);
  return <dl {...rest} className={cx("qk-statistic", "qk-statistic--" + size, className)}
    aria-busy={loading || undefined} data-qk-not-prose="">
    <dt className="qk-statistic__title">{title}</dt>
    <dd className="qk-statistic__body">
      <div className={"qk-statistic__content qk-statistic__content--" + size}>
        {loading ? <>
          <QuireSkeleton width="5ch" height="1em" animated={false} />
          <span className="sr-only">{text.loading}</span>
        </> : !measurement ? <>
          <span className="qk-statistic__empty" aria-hidden="true">{emptyValue}</span>
          <span className="sr-only">{text.empty}</span>
        </> : <>
          {prefix && <span className="qk-statistic__prefix">{prefix}</span>}
          <span className="qk-statistic__value" data-reserve={measurement.reserve}>
            {renderValue ? renderValue({ value: measurement.value, formattedValue: measurement.formattedValue })
              : measurement.parts.map((part, index) => <Fragment key={index}>{part.value}{part.type === "group" && <wbr />}</Fragment>)}
          </span>
          {suffix && <span className="qk-statistic__suffix">{suffix}</span>}
        </>}
      </div>
      {description && <div className="qk-statistic__description">{description}</div>}
    </dd>
  </dl>;
});
