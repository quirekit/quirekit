import { createElement, type ComponentPropsWithRef } from "react";
import type { QuireKitTypographyElement } from "@quirekit/ui/shared";
import { withRef } from "../shared/react";
import { QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent } from "../tooltip/tooltip";
import { cx } from "../shared/classes";
import type { QuireTypographyProps } from "./types";

/** @param props - Abbreviation and optional expansion. @returns An inline, focusable tooltip trigger only when an expansion exists. */
export const Abbreviation = /* @__PURE__ */ withRef(function Abbreviation({ title, ...native }: ComponentPropsWithRef<"abbr">) {
  const expansion = title?.trim();
  if (!expansion) return <abbr {...native} />;
  return <QuireTooltipRoot {...(native.id && { triggerId: native.id })}>
    <QuireTooltipTrigger asChild><abbr {...native} tabIndex={native.tabIndex ?? 0} data-qk-abbr="" /></QuireTooltipTrigger>
    <QuireTooltipContent content={expansion} />
  </QuireTooltipRoot>;
});

/** @param props - Desired semantics, optional text role and native attributes. @returns A single text element. */
export const QuireTypography = /* @__PURE__ */ withRef(function QuireTypography<Tag extends QuireKitTypographyElement = "p">({
  as, variant, codeStyle, className, ...native
}: QuireTypographyProps<Tag>) {
  const role = variant?.replace(/[A-Z]/gu, letter => "-" + letter.toLowerCase());
  const classes = cx("qk-typography", role && "qk-type-" + role,
    as === "code" && codeStyle === "inline" && "qk-typography--inline-code", className);
  if (as === "abbr") return <Abbreviation {...native} className={classes} />;
  return createElement(as ?? "p", { ...native, className: classes });
});
