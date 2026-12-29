import type { ReactNode } from "react";
import { QuireSeparator, QuireTypography } from "@quirekit/ui-react";

/** @param props Summary, actions and font rows of the active catalog.
 * @returns The result region, keeping the preview controls outside the scrolling list. */
export function EditorFontResults(props: {
  label: string;
  summary?: ReactNode;
  actions?: ReactNode;
  preview?: ReactNode;
  children?: ReactNode;
}) {
  return <section className="qk-font-hub__catalog" aria-label={props.label}>
    <header className="qk-font-hub__result-heading">
      <QuireTypography variant="helper">{props.summary}</QuireTypography>
      <div className="qk-font-hub__result-actions">{props.actions}</div>
    </header>
    {props.preview}
    <QuireSeparator decorative/>
    {props.children}
  </section>;
}
