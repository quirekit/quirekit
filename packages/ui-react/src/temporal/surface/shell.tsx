import { panelCloseClass, type TimeRangeEndpoint } from "@quirekit/ui/shared";
import { Drawer } from "@ark-ui/react/drawer";
import { Popover } from "@ark-ui/react/popover";
import { useContext, useEffect, useId, useLayoutEffect, useReducer, useRef, type CSSProperties, type KeyboardEvent, type SyntheticEvent } from "react";
import { FieldAction } from "../../fields/shared/action";
import { QuireDrawerRoot } from "../../drawer/drawer";
import { useNativeReset } from "../../fields/shared/control";
import { QuirePopoverContent, QuirePopoverRoot } from "../../popover/popover";
import { Overlay, useQuireKitMessages } from "../../providers/context";
import { ThemePortal } from "../../providers/portal";
import { QuireIcon } from "../../providers/icon";
import { useAdaptivePresentation } from "../../shared/presentation";
import { useControllable } from "../../shared/state";
import { cx } from "../../shared/classes";
import { DesktopAnchor, PressField } from "./anchor";
import type { SurfaceProps } from "./types";

/** @param props - Resident input and popup content. @returns One active shell, frozen through the close animation. */
export function PickerSurface({ settings, kind, range, field, panel, endpoint, onEndpoint, onClosed }: SurfaceProps) {
  const { label, disabled, readOnly, presentation, editable = false, openOnFocus = true, calendarDensity = "comfortable", numberOfMonths = 2 } = settings;
  const [requested, change] = useControllable(settings.open, settings.defaultOpen ?? false, settings.onOpenChange);
  const blocked = !!(disabled || readOnly);
  const open = !blocked && requested;
  const anchor = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  // An enclosing dialog lets focus enter only the dialog surface its controls name, not a plain element inside it.
  const surfaceId = panelId + "-surface";
  const opener = useRef<TimeRangeEndpoint | undefined>(undefined);
  const [switched, enterPanel] = useReducer((count: number) => count + 1, 0);
  const fieldFocus = useRef<HTMLElement | null>(null);
  const ignoreUntil = useRef(0);
  const presentationState = useAdaptivePresentation(anchor, presentation, open);
  const bottom = presentationState.resolved === "bottom";
  const { strategy } = useContext(Overlay);
  const picker = useQuireKitMessages("picker");
  const calendar = useQuireKitMessages("datePicker");
  const time = useQuireKitMessages(kind === "time" ? range ? "timeRangePicker" : "timePicker" :
    range ? "dateTimeRangePicker" : "dateTimePicker");
  const title = kind === "date" ? calendar.openCalendar(label) : time.openPanel(label);
  const Trigger = bottom ? Drawer.Trigger : Popover.Trigger;
  const mark = <QuireIcon name={kind === "time" ? "clock" : "calendar"} size={16} />;
  const button = <span className={kind === "date" ? "qk-date-picker__trigger" : "qk-time-picker__trigger"}>
    {/* Only a typed field needs a separate opening action; otherwise the value itself opens the panel. */}
    {editable ? <Trigger asChild><FieldAction ref={trigger} label={title} disabled={blocked} icon={kind === "time" ? "clock" : "calendar"} size={16} /></Trigger>
      : <span className="qk-picker__icon" aria-hidden="true">{mark}</span>}
  </span>;

  /** @param next - Visibility proposed by the active shell or field. */
  function setOpen(next: boolean) {
    if ((!next || !blocked) && open !== next) change(next);
  }
  /** Discard drafts on cancel, confirmation and form reset. */
  function close() { setOpen(false); }
  useNativeReset(anchor, settings.form, close);
  const previousOpen = useRef(false);
  useLayoutEffect(() => {
    if (!open) {
      fieldFocus.current = null;
      if (previousOpen.current) {
        ignoreUntil.current = Date.now() + 200;
        onClosed?.();
      }
    }
    previousOpen.current = open;
  }, [open, onClosed]);
  useLayoutEffect(() => { if (blocked && requested) change(false); }, [blocked, requested, change]);

  /** @param event - Focus or pointer activation of editable segments. */
  function openField(event: SyntheticEvent) {
    const target = event.target as HTMLElement;
    if (!editable) { if (event.type === "click") pressField(target); return; }
    if (target.closest("button")) { ignoreUntil.current = Date.now() + 200; return; }
    if (!openOnFocus || blocked || open || (event.type === "focus" && Date.now() < ignoreUntil.current)) return;
    if (!target.closest('[role="spinbutton"], [data-part="control"]')) return;
    if (bottom && event.type === "pointerdown") event.preventDefault();
    fieldFocus.current = bottom ? null : target.closest('[role="spinbutton"]');
    setOpen(true);
  }

  /** @returns The resident opening targets of a field without typing. */
  const values = () => [...anchor.current?.querySelectorAll<HTMLElement>("[data-picker-value]") ?? []];
  /** @returns The current day, time column or side switch. Two desktop editors share a panel, so enter the chosen side. */
  function panelFocus() {
    const side = body.current?.querySelectorAll<HTMLElement>(".qk-picker__range-editors > section")[endpoint === "end" ? 1 : 0] ?? body.current;
    return side?.querySelector<HTMLElement>(
      '[data-view="day"][data-part="table-cell-trigger"][tabindex="0"], [role="listbox"], [role="tab"][aria-selected="true"]') ?? null;
  }
  useEffect(() => { if (switched) panelFocus()?.focus({ preventScroll: true }); }, [switched]);

  /** @param side - Chosen endpoint, when the gesture identifies one. */
  function openSide(side: TimeRangeEndpoint | undefined) {
    opener.current = side;
    onEndpoint?.(side);
    setOpen(true);
  }
  /** @param target - Element pressed by a pointer, Enter or Space. Opens, switches sides or closes a field without typing. */
  function pressField(target: HTMLElement) {
    const value = target.closest<HTMLElement>("[data-picker-value]");
    if (target.closest('[data-part="label"]')) { values()[0]?.focus(); return; }
    if (blocked || (!value && target.closest("button")) || !target.closest(".qk-date-input__control, .qk-time-input__control")) return;
    const side = value?.dataset["endpoint"] as TimeRangeEndpoint | undefined;
    if (!open) openSide(side);
    else if (!side || side === endpoint) close();
    else { opener.current = side; onEndpoint?.(side); enterPanel(); }
  }
  /** @param event - Down Arrow opens; editable segments reserve the plain key for changing their value. */
  function openByKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "ArrowDown" || (editable && !event.altKey)) return;
    const value = (event.target as HTMLElement).closest<HTMLElement>("[data-picker-value]");
    if (!editable && !value) return;
    event.preventDefault();
    if (editable) setOpen(true);
    else if (!open && !blocked) openSide(value?.dataset["endpoint"] as TimeRangeEndpoint | undefined);
  }

  const surface = {
    open: open && presentationState.ready, onOpenChange: setOpen, onExitComplete: presentationState.completeExit,
    initialFocusEl: () => fieldFocus.current ?? panelFocus(),
    finalFocusEl: () => editable ? trigger.current
      : values().find(value => value.dataset["endpoint"] === (opener.current ?? endpoint)) ?? values()[0] ?? null
  };
  const resident = <div className={cx("qk-picker__anchor", !editable && !blocked && "qk-picker__anchor--select")} ref={anchor} onFocus={openField} onClick={openField}
    onPointerDown={bottom ? openField : undefined} onKeyDown={openByKey}>
    <DesktopAnchor.Provider value={!bottom}>
      <PressField.Provider value={editable ? null : { open, endpoint, panelId: bottom ? panelId : surfaceId }}>{field({ open, trigger: button, close })}</PressField.Provider>
    </DesktopAnchor.Provider>
  </div>;
  const content = open && <div id={panelId} ref={body}>{panel({ bottom, close })}</div>;
  if (bottom) return <QuireDrawerRoot side="bottom" dragEnabled={false} {...surface}>
    {resident}
    <ThemePortal>
      <Drawer.Backdrop className="qk-drawer__backdrop" />
      <Drawer.Positioner className="qk-drawer__positioner qk-drawer__positioner--bottom">
        <Drawer.Content draggable={false} className="qk-drawer__content qk-drawer__content--bottom qk-picker__sheet">
          <header className="qk-picker__sheet-header">
            <Drawer.Title className="qk-drawer__title">{label}</Drawer.Title>
            <Drawer.CloseTrigger className={panelCloseClass + " qk-picker__close"} aria-label={picker.close}><QuireIcon name="close" size={16} /></Drawer.CloseTrigger>
          </header>
          <div className="qk-picker__sheet-body" aria-label={label}>{content}</div>
        </Drawer.Content>
      </Drawer.Positioner>
    </ThemePortal>
  </QuireDrawerRoot>;
  return <QuirePopoverRoot {...surface} ids={{ content: surfaceId }} positioning={{
    strategy: strategy ?? "fixed", gutter: 4,
    async updatePosition({ floatingElement, updatePosition }) {
      const control = anchor.current?.querySelector<HTMLElement>(".qk-picker__control-anchor");
      if (!control || !floatingElement?.isConnected) return;
      // Measure the larger available side before placement to avoid a resize/flip feedback loop.
      const rect = control.getBoundingClientRect();
      const viewport = control.ownerDocument.documentElement.clientHeight;
      floatingElement.style.setProperty("--qk-picker-available-height", Math.floor(Math.max(rect.top - 12, viewport - rect.bottom - 12, 0)) + "px");
      await updatePosition();
    }
  }} onInteractOutside={event => {
    if (anchor.current?.contains(event.detail.originalEvent.target as Node)) event.preventDefault();
  }}>
    {resident}
    <QuirePopoverContent showArrow={false} aria-label={label}
      style={kind === "date" && range ? { "--qk-calendar-month-count": numberOfMonths } as CSSProperties : undefined}
      className={kind === "date" ? cx(range ? "qk-date-range-picker__panel" : "qk-date-picker__panel", "qk-date-picker__panel--" + calendarDensity)
        : cx("qk-time-picker__panel", kind === "date-time" && "qk-date-time-picker__panel")}>
      {content}
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}
