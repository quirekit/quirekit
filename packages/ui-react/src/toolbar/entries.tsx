import { memo, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { entryReadsContext, resolveQuireKitToolbarEntrySpan, toolbarCollapseKey, toolbarSheetEntries, toolbarSheetClosesOn,
  type QuireKitToolbarEntry, type QuireKitToolbarExecuteEvent, type QuireKitToolbarRow } from "@quirekit/ui/shared";
import { QuireFileIcon } from "../display/identity/file-icon";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { QuireButton } from "../button/button";
import { QuireTaskPanel } from "../tasks/panel";
import { QuirePopoverRoot, QuirePopoverContent, QuirePopoverTrigger } from "../popover/popover";
import { QuireMenu } from "../menu";
import { QuireToolbarAction, QuireToolbarToggle } from "./item";
import { QuireToolbarGroup, QuireToolbarSeparator } from "./group";
import { QuireToolbarDisclosure, QuireToolbarSelector, QuireToolbarSplitButton } from "./disclosure";
import type { QuireKitToolbarRendererScope, ToolbarConfig } from "./types";

/** @param props - One configured entry under its full ownership path. @returns A control or custom renderer. */
const Entry = memo(function Entry({ item, path, disabled, config }: {
  item: QuireKitToolbarEntry; path: string[]; disabled: boolean; config: ToolbarConfig;
}) {
  const { Toolbar, renderers, renderItem, renderContent, context } = config;
  const more = useQuireKitMessages("toolbar").more;
  const cancel = useQuireKitMessages("actionSheet").cancel;
  const [open, update] = useState(item.expanded ?? false);
  const blocked = !!(item.disabled || disabled || item.hidden);
  const locked = blocked || !!item.disclosureDisabled;
  const expanded = !locked && (item.expanded ?? open);
  const pending = useRef<boolean | undefined>(undefined);
  const active = useRef(false);
  useLayoutEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  /** @param next - Requested state. Ignore duplicate requests from composed trigger handlers. */
  function change(next: boolean) {
    if (!active.current || (next && locked) || next === pending.current || next === (item.expanded ?? open)) return;
    pending.current = next;
    queueMicrotask(() => { pending.current = undefined; });
    update(next); config.onOpenChange?.({ item, path, expanded: next });
  }
  useLayoutEffect(() => {
    if (locked && (item.expanded ?? open)) change(false);
    else if (item.expanded !== undefined) update(item.expanded);
  }, [locked, item.expanded]);
  /** @param source - Activation route. @param value - Command key. @param payload - Host argument. @param nativeEvent - Origin. @param pressed - Next toggle state. */
  function dispatch(source: QuireKitToolbarExecuteEvent["source"], value = item.value, payload = item.payload, nativeEvent?: Event, pressed?: boolean) {
    if (!active.current || blocked || (source === "action" && item.actionDisabled) || (source === "popup" && !expanded)) return;
    config.onExecute?.({ item, source, path: source === "menu" ? [...path, value] : path, value, payload,
      ...(nativeEvent && { nativeEvent }), ...(pressed !== undefined && { pressed }) });
  }
  const scope: QuireKitToolbarRendererScope = { item, path, context, disabled: blocked, expanded, setExpanded: change,
    execute: (payload, event) => dispatch(item.kind === "custom" ? "custom" : "popup", item.value, payload, event) };
  const Custom = item.renderer && renderers?.[item.renderer];
  if (item.kind === "custom") return Custom ? <Custom scope={scope} /> : renderItem?.(scope);
  const icon = item.fileKind ? <QuireFileIcon kind={item.fileKind} size={16} /> : item.icon || item.iconData ? <QuireIcon {...(item.icon && { name: item.icon })} {...(item.iconData && { data: item.iconData })}
    {...(item.iconAccentColor && { accentColor: item.iconAccentColor })} {...(item.iconEmpty !== undefined && { empty: item.iconEmpty })} /> : null;
  const text = item.text ?? ((!icon || config.labels) ? item.label : undefined);
  const props = { ...item.attributes, ...(item.description && { "aria-description": item.description }), label: item.label, text, disabled: blocked, tooltip: item.tooltip,
    shortcut: item.shortcut, disabledReason: item.disabledReason, describedBy: item.describedBy };
  if (item.kind === "toggle") return <QuireToolbarToggle {...props} pressed={item.pressed ?? false}
    onActivate={(pressed, event) => dispatch("toggle", item.value, item.payload, event.nativeEvent, pressed)}>{icon}</QuireToolbarToggle>;
  if (!item.kind || item.kind === "action") return <QuireToolbarAction {...props}
    onActivate={event => dispatch("action", item.value, item.payload, event.nativeEvent)}>{icon}</QuireToolbarAction>;

  const { contentAttributes, restoreFocus = true, ...surface } = item.overlayProps ?? {};
  const { class: className, ...attributes } = contentAttributes ?? {};
  const portal = surface.portalTarget ? { portalTarget: surface.portalTarget } : {};
  const Content = item.contentRenderer && renderers?.[item.contentRenderer];
  const body = expanded && (Content ? <Content scope={scope} /> : renderContent?.(scope));
  const popup = <QuirePopoverContent {...attributes} {...portal} className={className} aria-label={item.label}
    showArrow={false} padding={item.contentPadding ?? "default"}>{body}</QuirePopoverContent>;
  const triggerProps = { ...props, expanded, disabled: locked, onExpandedChange: change, toggleOnClick: false };
  const disclosure = item.kind === "disclosure" || (item.kind === "menu" && item.trigger === "disclosure");
  const trigger = (role: "dialog" | "menu") => disclosure
    ? <QuireToolbarDisclosure {...triggerProps} indicator={item.indicator ?? item.kind === "menu"} popup={item.popup ?? role}>{icon}</QuireToolbarDisclosure>
    : <QuireToolbarSelector {...triggerProps} text={item.text ?? item.label} popup={role}>{icon}</QuireToolbarSelector>;
  const optionsLabel = item.disclosureLabel ?? more + " · " + item.label;
  const menu = (button: ReactNode) => <QuireMenu {...surface} {...attributes} className={className} open={expanded}
    onOpenChange={change} ariaLabel={item.kind === "split" ? optionsLabel : item.label} trigger={button} items={item.items ?? []}
    onSelect={key => dispatch("menu", key)} />;
  if (item.kind === "disclosure" && !item.contentRenderer && !renderContent)
    return <QuireToolbarDisclosure {...triggerProps} toggleOnClick indicator={item.indicator ?? false} popup={item.popup ?? "dialog"}
      onActivate={(_, event) => dispatch("action", item.value, item.payload, event.nativeEvent)}>{icon}</QuireToolbarDisclosure>;
  if (item.kind === "split") return <QuireToolbarSplitButton {...item.attributes} label={item.label} text={text}
    actionLabel={item.actionLabel ?? item.label} disclosureLabel={optionsLabel}
    pressed={item.pressed} actionTooltip={item.actionTooltip ?? item.tooltip} disclosureTooltip={item.disclosureTooltip ?? item.tooltip}
    disabledReason={item.disabledReason} disabled={blocked} actionDisabled={item.actionDisabled} disclosureDisabled={item.disclosureDisabled}
    expanded={expanded} onExpandedChange={change} overlay="popover" overlayContent={popup}
    disclosure={item.items && menu(<QuireToolbarDisclosure {...triggerProps} text={undefined} className="qk-toolbar__split-disclosure"
      label={optionsLabel} tooltip={item.disclosureTooltip ?? item.tooltip}><QuireIcon name="chevronDown" /></QuireToolbarDisclosure>)}
    onAction={event => dispatch("action", item.value, item.payload, event.nativeEvent)}>{icon}</QuireToolbarSplitButton>;
  if (config.popupPresentation === "bottom") return <QuireTaskPanel {...portal} title={item.label} presentation="bottom" maxHeight="72dvh"
    restoreFocus={restoreFocus} open={expanded} onOpenChange={change} trigger={trigger("dialog")}
    footer={<QuireButton variant="soft" className="qk-task__target w-full" onClick={() => change(false)}>{cancel}</QuireButton>}>
    {item.items ? <Toolbar label={item.label} items={toolbarSheetEntries(item.items)} mode="mobile" orientation="vertical" overflow="visible"
      align="start" className="qk-toolbar--overflow-sheet" onExecute={event => {
        dispatch("menu", event.value, item.payload, event.nativeEvent);
        if (toolbarSheetClosesOn(item.items ?? [], event.value)) change(false);
      }} /> : body}
  </QuireTaskPanel>;
  if (item.kind === "menu") return menu(trigger("menu"));
  return <QuirePopoverRoot open={expanded} onOpenChange={change} restoreFocus={restoreFocus}>
    <QuirePopoverTrigger asChild>{trigger("dialog")}</QuirePopoverTrigger>{popup}</QuirePopoverRoot>;
}, (previous, next) => {
  if (previous.item !== next.item || previous.disabled !== next.disabled ||
    previous.path.length !== next.path.length || previous.path.some((value, i) => value !== next.path[i])) return false;
  const a = previous.config, b = next.config;
  if (a === b) return true;
  // Only custom controls and overlay bodies consume host context. Other options are shared.
  return (Object.keys(a) as (keyof ToolbarConfig)[]).every(key =>
    Object.is(a[key], b[key]) || key === "context" && !entryReadsContext(next.item));
});

/** @param props - One level of rows or groups. @returns Nested controls without additional roving scopes. */
function Items({ items, config, path, disabled = false, group }: {
  items: readonly QuireKitToolbarEntry[]; config: ToolbarConfig; path: string[]; disabled?: boolean; group?: QuireKitToolbarEntry;
}) {
  return items.filter(item => !item.hidden).map(item => {
    const next = [...path, item.value];
    const desired = config.sizing === "units" || item.span !== undefined
      ? resolveQuireKitToolbarEntrySpan(item) : null;
    const span = desired !== null && config.mobile && item.kind === "split" ? Math.max(2, desired) : desired;
    const node = item.kind === "separator" ? <QuireToolbarSeparator /> : item.kind === "group"
      ? <QuireToolbarGroup label={item.label}><Items items={item.children ?? []} config={config} group={item} path={next}
          disabled={disabled || !!item.disabled} /></QuireToolbarGroup>
      : <Entry item={item} path={next} disabled={disabled} config={config} />;
    const sized = span && item.kind !== "group" && item.kind !== "separator"
      ? <div className="qk-toolbar__slot" style={{ "--qk-toolbar-span": String(span) } as CSSProperties}>{node}</div> : node;
    const unit = config.units && (path.length === 0 ? item.kind !== "group" : path.length === 1);
    return <div key={item.value} className={unit ? "qk-toolbar__unit" : undefined} style={unit ? undefined : { display: "contents" }}
      data-qk-toolbar-unit={unit ? (group ? toolbarCollapseKey(group, item) : item.value) : undefined}>{sized}</div>;
  });
}

/** @param props - Top-level contribution. @returns Configured controls in a shared focus group. */
export const ToolbarBody = memo(function ToolbarBody({ rows, items, config }: {
  rows: readonly QuireKitToolbarRow[] | undefined; items: readonly QuireKitToolbarEntry[]; config: ToolbarConfig;
}) {
  return rows ? rows.filter(row => !row.hidden && row.items.some(item => !item.hidden)).map(row =>
    <div key={row.value} role="group" aria-label={row.label} data-qk-toolbar-row={row.value} className="qk-toolbar__row">
      <Items items={row.items} path={[row.value]} config={config} disabled={!!row.disabled} />
    </div>) : <Items items={items} path={[]} config={config} />;
});
