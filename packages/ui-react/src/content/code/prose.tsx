import { useEffect, useState } from "react";
import { withRef } from "../../shared/react";
import { QuireTabs } from "../../navigation";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import { QuireCodeBlock } from "./block";
import type { QuireProsePreviewProps, QuireProseSourceProps } from "./types";

/** @param props - Document fence and presentation. @returns Source with document-specific defaults and metadata. */
export const QuireProseSource = /* @__PURE__ */ withRef(function QuireProseSource({ code = "", language, filename, highlights, meta, presentation = "document",
  header, collapsible = true, defaultCollapsed, variant, density, highlightedLines, renderCode, children,
  className, ...rest }: QuireProseSourceProps) {
  const embedded = presentation === "embedded";
  const source = renderCode ?? children;
  const context = { code, language: language ?? undefined, filename: filename ?? undefined, highlights, meta: meta ?? undefined };
  return <QuireCodeBlock {...rest} code={code} {...(language != null && { language })} {...(filename != null && { filename })}
    className={cx("qk-prose-source", embedded && "qk-prose-source--embedded", className)}
    header={header ?? !embedded} collapsible={collapsible} defaultCollapsed={defaultCollapsed ?? !embedded}
    variant={variant ?? (embedded ? "plain" : "soft")} density={density ?? (embedded ? "compact" : "regular")}
    highlightedLines={highlightedLines ?? highlights ?? []}
    {...(source != null && { renderCode: () => typeof source === "function" ? source(context) : source })} />;
});

/** @param props - Live preview and optional source. @returns A stable preview and a retained, lazily mounted source panel. */
export const QuireProsePreview = /* @__PURE__ */ withRef(function QuireProsePreview({ value, defaultValue = "preview", label, overflow = "hidden", onValueChange,
  children, source, className, style, ...rest }: QuireProsePreviewProps) {
  const text = useQuireKitMessages("prose");
  const [selected, setSelected] = useControllable(value, defaultValue, onValueChange);
  const [visited, setVisited] = useState(selected === "source");
  useEffect(() => { if (selected === "source") setVisited(true); }, [selected]);
  const preview = <div className="qk-prose-preview__content">{children}</div>;
  return <div {...rest} className={cx("qk-prose-preview", className)} style={{ overflow, ...style }}
    data-qk-not-prose="" data-qk-not-typography="">
    {source == null ? preview : <QuireTabs value={selected} size="md" label={label ?? text.previewTabs} contentPadding="none"
      items={[{ value: "preview", label: text.preview }, { value: "source", label: text.source }]}
      onValueChange={next => { if (next === "source" || next === "preview") setSelected(next); }}
      renderContent={item => item.value === "preview" ? preview
        : (visited || selected === "source") && <div className="qk-prose-preview__source">
          {typeof source === "function" ? source() : source}
        </div>} />}
  </div>;
});
