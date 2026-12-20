import type { ComponentPropsWithRef } from "react";
import { withRef } from "../shared/react";
import { Abbreviation } from "../layout/typography";
import { cx } from "../shared/classes";
import type { QuireProseHeadingProps, QuireProseImgProps, QuireProsePreProps } from "./types";

/** @param Tag - Native heading rank. @returns Heading accepting a host-generated identifier and optional permalink. */
function heading(Tag: "h1" | "h2" | "h3" | "h4" | "h5" | "h6") {
  /** @param props - Heading content and permalink behavior. @returns The heading at the requested rank. */
  const Heading = /* @__PURE__ */ withRef(function Heading({ id, anchor = true, className, children, ...native }: QuireProseHeadingProps) {
    return <Tag {...native} id={id} className={cx("qk-prose-node", className)}>
      {id && anchor ? <a href={"#" + encodeURIComponent(id)}>{children}</a> : children}
    </Tag>;
  }, "QuireProse" + Tag.toUpperCase());
  return Heading;
}

export const QuireProseH1 = heading("h1");
export const QuireProseH2 = heading("h2");
export const QuireProseH3 = heading("h3");
export const QuireProseH4 = heading("h4");
export const QuireProseH5 = heading("h5");
export const QuireProseH6 = heading("h6");

/** @param props - Abbreviated text and expansion. @returns Inline content with the same tooltip behavior as Typography. */
export const QuireProseAbbr = /* @__PURE__ */ withRef(function QuireProseAbbr({ className, ...native }: ComponentPropsWithRef<"abbr">) {
  return <Abbreviation {...native} className={cx("qk-prose-node", className)} />;
});

/** @param props - Code, native attributes and optional custom renderer. @returns A single preformatted block. */
export const QuireProsePre = /* @__PURE__ */ withRef(function QuireProsePre({ code, language, filename, highlights, meta, className, children, ...native }: QuireProsePreProps) {
  return <pre tabIndex={0} aria-label={filename || language || "Code"} {...native} className={cx("qk-prose-node", className)}>
    {typeof children === "function" ? children({ code, language, filename, highlights, meta }) : children ?? <code>{code ?? ""}</code>}
  </pre>;
});

/** @param props - Attributes for the native table. @returns A keyboard-scrollable frame and its table. */
export const QuireProseTable = /* @__PURE__ */ withRef(function QuireProseTable({ className, ...native }: ComponentPropsWithRef<"table">) {
  return <div className="qk-prose-table" tabIndex={0}>
    <table {...native} className={cx("qk-prose-node", className)} />
  </div>;
});

/** @param props - Source, alternative text and native image options. @returns An inline image valid inside a paragraph. */
export const QuireProseImg = /* @__PURE__ */ withRef(function QuireProseImg({ loading = "lazy", decoding = "async", className, ...native }: QuireProseImgProps) {
  return <img {...native} loading={loading} decoding={decoding} className={cx("qk-prose-node", className)} />;
});
