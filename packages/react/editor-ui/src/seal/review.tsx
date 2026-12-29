import { useLayoutEffect, useMemo, useRef } from "react";
import { QuireAccordion, QuireDescriptions, QuireEmptyState, QuireIcon, QuireIconButton, QuireTag, useQuireKitLocale } from "@quirekit/ui-react";
import { revealSignatureCard, signatureReviewList, signatureReviewText } from "@quirekit/editor-ui/controls";
import type { ReviewProps } from "./types";

/** @param props - Findings, selected signature and document-owned actions.
 * @returns A single expanded report, with reader-provided appearance and evidence.
 */
export function EditorSignatureReview(props:ReviewProps) {
  const {overview,entries,active,onSelect,emptyTitle,emptyDescription} = props;
  const locale = useQuireKitLocale();
  const text = signatureReviewText(props.locale ?? locale);
  const list = useRef<HTMLDivElement>(null);
  const pending = useRef<number | undefined>(undefined);
  const report = useMemo(() => signatureReviewList(entries),[entries]);
  const current = active === undefined ? undefined : report.cards[active];
  useLayoutEffect(() => {
    if (active !== undefined && pending.current === active) revealSignatureCard(list.current,active);
    pending.current = undefined;
  },[active,report]);

  /** @param direction - Move one signature backward or forward, wrapping at an end. */
  function step(direction:-1|1): void {
    const index = report.step(active,direction);
    if (index === undefined) return;
    pending.current = index;
    onSelect(index);
    if (index === active) revealSignatureCard(list.current,index);
  }

  return <div className="signature-review qk-signature-review qk-layout-column">
    {!entries.length ? <QuireEmptyState title={emptyTitle ?? text.empty} description={emptyDescription ?? ""} size="sm"/> : <>
      <section className="qk-signature-review__overview qk-layout-field" aria-label={text.overview}>
        <div className="qk-signature-review__toolbar qk-layout-row">
          {overview && <QuireTag color={overview.color} size="sm">{overview.label}</QuireTag>}
          <span className="qk-signature-review__stepper qk-layout-caption">
            <QuireIconButton label={text.previous} variant="text" size="sm" onClick={() => step(-1)}>
              <QuireIcon name="chevronLeft"/>
            </QuireIconButton>
            <span aria-live="polite">{active === undefined ? "–" : active+1}/{entries.length}</span>
            <QuireIconButton label={text.next} variant="text" size="sm" onClick={() => step(1)}>
              <QuireIcon name="chevronRight"/>
            </QuireIconButton>
          </span>
        </div>
        {overview && <p className="qk-signature-review__text qk-layout-note" role="status">{overview.summary}</p>}
      </section>
      <div ref={list} className="qk-signature-review__list">
        <QuireAccordion role="list" items={report.cards} value={report.expanded(active)} label={text.list}
          collapsible lazyMount unmountOnExit onValueChange={keys => onSelect(report.selection(keys))}
          renderTrigger={item => {
            const {entry,index} = report.byKey.get(item.value)!;
            return <span className="qk-signature-review__head" data-signature-index={index}>
              <span className="qk-signature-review__appearance">
                {props.appearance?.(index) ?? <span className="qk-signature-review__icon" aria-hidden="true"><QuireIcon name="fileCheck"/></span>}
              </span>
              <span className="qk-signature-review__name" title={entry.title}>{entry.title}</span>
              <span className="qk-signature-review__meta">
                <QuireTag color={entry.status.color} size="sm">{entry.status.label}</QuireTag>
                <span className="qk-signature-review__context" title={entry.subtitle}>{entry.subtitle}</span>
              </span>
            </span>;
          }}
          renderContent={item => current?.value === item.value && <div className="qk-layout-form qk-layout-break">
            <p className="qk-signature-review__conclusion" data-tone={current.entry.status.color}>{current.entry.conclusion}</p>
            {props.actions?.(current.index)}
            {current.entry.groups.map((group,index) => <section key={group.title} className="qk-signature-review__group qk-layout-field">
              <h3>{group.title}</h3>
              {props.beforeFacts?.(current.index,index)}
              <QuireDescriptions items={group.items} columns={1} orientation="horizontal" labelWidth="5.5em"
                density="compact" label={text.group(current.entry.title,group.title)}/>
              {group.note && <p className="qk-signature-review__note">{group.note}</p>}
            </section>)}
          </div>}/>
      </div>
    </>}
  </div>;
}
