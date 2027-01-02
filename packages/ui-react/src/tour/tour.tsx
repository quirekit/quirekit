import { Tour, useTour } from "@ark-ui/react/tour";
import { readTourPlacement, readTourPosition, tourSpotlightGap, watchTourStep, type QuireKitTourFinish, type QuireKitTourLayout } from "@quirekit/ui/shared";
import { useEffect, useRef, useState } from "react";
import { QuireButton } from "../button/button";
import { useQuireKitMessages } from "../providers/context";
import { ThemePortal } from "../providers/portal";
import type { QuireTourProps } from "./types";

/** One step and what the reader did with it. */
interface StepProps {
  /** Step with its place in the tour. */
  position: NonNullable<ReturnType<typeof readTourPosition>>;
  /** The step is done. */
  advance: () => void;
  /** Show the previous explanation. */
  back: () => void;
  /** The uncovered element left the page. */
  lost: () => void;
  /** End the tour. */
  finish: (reason: QuireKitTourFinish) => void;
}

/** @param props - Step and its outcomes. @returns One Ark tour, so its focus trap and page effects end with the step. */
function TourStep({ position, ...handlers }: StepProps) {
  const text = useQuireKitMessages("tour");
  const { step } = position;
  const live = useRef(handlers);
  live.current = handlers;
  const [layout, measure] = useState<QuireKitTourLayout>({ radius: tourSpotlightGap, inside: false });
  const api = useTour({
    steps: [{ id: step.id, title: step.title, description: step.description ?? "", target: step.target, get placement() { return readTourPlacement(step); } }],
    closeOnInteractOutside: false,
    keyboardNavigation: false,
    spotlightOffset: { x: tourSpotlightGap, y: tourSpotlightGap },
    spotlightRadius: layout.radius,
    onStatusChange: ({ status }) => {
      if (status === "dismissed") live.current.finish("skipped");
      else if (status === "not-found") live.current.finish("missing");
    }
  });
  const start = useRef(api.start);
  start.current = api.start;
  useEffect(() => { start.current(); }, []);
  useEffect(() => {
    if (!api.open) return;
    return watchTourStep(step, { layout: measure, advance: () => live.current.advance(), lost: () => live.current.lost() });
  }, [api.open, step]);
  /** Uses the requested control for the reader, or moves on when the step only explains. */
  function next() {
    const control = step.action?.();
    if (control) control.click(); else handlers.advance();
  }
  // A viewport-sized frame gives the cut-out and the explanation one coordinate origin wherever the portal mounts.
  return <Tour.Root tour={api}><ThemePortal><div className="qk-tour">
    <Tour.Backdrop className="qk-tour__backdrop" />
    <Tour.Spotlight className="qk-tour__spotlight" />
    <Tour.Positioner className="qk-tour__positioner" data-inside={layout.inside || undefined}><Tour.Content className="qk-tour__content">
      <Tour.Arrow className="qk-tour__arrow"><Tour.ArrowTip className="qk-tour__arrow-tip" /></Tour.Arrow>
      <Tour.Title className="qk-tour__title">{step.title}</Tour.Title>
      {step.description && <Tour.Description className="qk-tour__description">{step.description}</Tour.Description>}
      <div className="qk-tour__footer">
        {position.total > 1 && <span className="qk-tour__progress">{text.progress(position.index + 1, position.total)}</span>}
        {position.next && <QuireButton size="sm" variant="ghost" onClick={() => handlers.finish("skipped")}>{text.skip}</QuireButton>}
        {position.back && <QuireButton size="sm" variant="soft" onClick={handlers.back}>{text.previous}</QuireButton>}
        <QuireButton size="sm" color="primary" variant="solid" onClick={next}>{position.next ? text.next : text.done}</QuireButton>
      </div>
    </Tour.Content></Tour.Positioner>
  </div></ThemePortal></Tour.Root>;
}

/** @param props - Steps, current step and its requests. @returns A dimmed page with one uncovered element, or nothing while closed. */
export function QuireTour({ steps, step = null, onStepChange, onFinish }: QuireTourProps) {
  const position = readTourPosition(steps, step);
  const id = position?.step.id, delay = position?.step.delay ?? 0;
  const [shown, show] = useState<string | null>(null);
  const focused = useRef<HTMLElement | null>(null);
  useEffect(() => {
    if (!id) return;
    if (!focused.current && document.activeElement instanceof HTMLElement) focused.current = document.activeElement;
    const timer = setTimeout(() => show(id), delay);
    return () => { clearTimeout(timer); show(null); };
  }, [id, delay]);
  if (!position || shown !== id) return null;
  /** @param reason - Why the tour ends; focus returns to where the reader started it. */
  function finish(reason: QuireKitTourFinish) {
    onStepChange?.(null);
    onFinish?.(reason);
    if (focused.current?.isConnected) focused.current.focus({ preventScroll: true });
    focused.current = null;
  }
  /** Goes back one step when what this step explains was closed, such as a cancelled dialog. */
  function lost() {
    const previous = position && steps[position.index - 1];
    if (previous?.target()) onStepChange?.(previous.id); else finish("missing");
  }
  return <TourStep key={id} position={position} lost={lost} finish={finish} back={() => onStepChange?.(position.back)}
    advance={() => { if (position.next) onStepChange?.(position.next); else finish("completed"); }} />;
}
