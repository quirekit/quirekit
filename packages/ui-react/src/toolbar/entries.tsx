import { memo, type CSSProperties, type ReactNode } from "react";
import { controlEntryKey, entryReadsContext, resolveQuireKitToolbarEntrySpan, toolbarCollapseKey, toolbarPopupContent, toolbarSheetEntries, toolbarSheetClosesOn, toolbarUsesSheet,
  type QuireKitToolbarEntry, type QuireKitToolbarRow } from "@quirekit/ui/shared";
import { QuireFileIcon } from "../display/identity/file-icon";
import { QuireIcon } from "../providers/icon";
import { useQuireKitMessages } from "../providers/context";
import { ToolbarSheet } from "./sheet";
import { QuirePopoverRoot, QuirePopoverContent, QuirePopoverTrigger } from "../popover/popover";
import { QuireMenu } from "../menu";
import { QuireToolbarAction, QuireToolbarToggle } from "./item";
import { QuireToolbarGroup, QuireToolbarSeparator } from "./group";
import { QuireToolbarDisclosure, QuireToolbarSelector, QuireToolbarSplitButton } from "./disclosure";
import { useToolbarEntry } from "./state";
import { ControlMenu } from "./menu/menu";
import type { ToolbarConfig } from "./types";

/** @param props - One configured entry under its full ownership path. @returns A control or custom renderer. */
const Entry = memo(function Entry({ item, path, disabled, config }: {
  item: QuireKitToolbarEntry; path: string[]; disabled: boolean; config: ToolbarConfig;
}) {
  const { Toolbar, renderers, renderItem, renderContent } = config;
  const more = useQuireKitMessages("toolbar").more;
  const { blocked, locked, expanded, change, dispatch, scope } = useToolbarEntry(item, path, disabled, config);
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

  const { surface, restoreFocus, portal, content } = toolbarPopupContent(item);
  const { class: className, style, ...attributes } = content;
  const Content = item.contentRenderer && renderers?.[item.contentRenderer];
  const body = expanded && (Content ? <Content scope={scope} /> : renderContent?.(scope));
  const popup = <QuirePopoverContent {...attributes} className={className} aria-label={item.label}
    showArrow={false} style={style as CSSProperties}>{body}</QuirePopoverContent>;
  const triggerProps = { ...props, expanded, disabled: locked, onExpandedChange: change, toggleOnClick: false };
  const disclosure = item.kind === "disclosure" || (item.kind === "menu" && item.trigger === "disclosure");
  const trigger = (role: "dialog" | "menu") => disclosure
    ? <QuireToolbarDisclosure {...triggerProps} indicator={item.indicator ?? item.kind === "menu"} popup={item.popup ?? role}>{icon}</QuireToolbarDisclosure>
    : <QuireToolbarSelector {...triggerProps} text={item.text ?? item.label} popup={role}>{icon}</QuireToolbarSelector>;
  if (item.kind === "menu" && item.children) return <ControlMenu {...surface} {...attributes} className={className} label={item.label} items={item.children}
    path={path} open={expanded} onOpenChange={change} keepOpen={item.overlayProps?.closeOnSelect === false} config={config}
    trigger={<QuireToolbarDisclosure {...triggerProps} indicator={item.indicator ?? true}>{icon}</QuireToolbarDisclosure>} />;
  const optionsLabel = item.disclosureLabel ?? more + " · " + item.label;
  const menu = (button: ReactNode) => <QuireMenu {...surface} {...attributes} className={className} open={expanded}
    onOpenChange={change} ariaLabel={item.kind === "split" ? optionsLabel : item.label} trigger={button} items={item.items ?? []}
    onSelect={key => dispatch("menu", key)} />;
  if (item.kind === "disclosure" && !item.contentRenderer && !renderContent)
    return <QuireToolbarDisclosure {...triggerProps} toggleOnClick indicator={item.indicator ?? false} popup={item.popup ?? "dialog"}
      onActivate={(_, event) => dispatch("action", item.value, item.payload, event.nativeEvent)}>{icon}</QuireToolbarDisclosure>;
  const bottom = toolbarUsesSheet(item, config.popupPresentation === "bottom", !!renderContent);
  const sheet = (button: ReactNode, title: string) => <ToolbarSheet {...portal} item={item} title={title}
    restoreFocus={restoreFocus} open={expanded} onOpenChange={change} trigger={button}>
    {item.items ? <Toolbar label={item.label} items={toolbarSheetEntries(item.items)} mode="mobile" popupPresentation="bottom" orientation="vertical" overflow="visible"
      align="start" className="qk-toolbar--overflow-sheet" onExecute={event => {
        dispatch("menu", event.value, item.payload, event.nativeEvent);
        if (toolbarSheetClosesOn(item.items ?? [], event.value)) change(false);
      }} /> : body}
  </ToolbarSheet>;
  if (item.kind === "split") {
    const arrow = <QuireToolbarDisclosure {...triggerProps} text={undefined} className="qk-toolbar__split-disclosure"
      popup={bottom ? "dialog" : "menu"} label={optionsLabel} tooltip={item.disclosureTooltip ?? item.tooltip}>
      <QuireIcon name="chevronDown" />
    </QuireToolbarDisclosure>;
    return <QuireToolbarSplitButton {...item.attributes} label={item.label} text={text}
      actionLabel={item.actionLabel ?? item.label} disclosureLabel={optionsLabel}
      pressed={item.pressed} actionTooltip={item.actionTooltip ?? item.tooltip} disclosureTooltip={item.disclosureTooltip ?? item.tooltip}
      disabledReason={item.disabledReason} disabled={blocked} actionDisabled={item.actionDisabled} disclosureDisabled={item.disclosureDisabled}
      expanded={expanded} onExpandedChange={change} overlay="popover" overlayContent={popup}
      disclosure={bottom ? sheet(arrow, optionsLabel) : item.items && menu(arrow)}
      onAction={event => dispatch("action", item.value, item.payload, event.nativeEvent)}>{icon}</QuireToolbarSplitButton>;
  }
  if (bottom) return sheet(trigger("dialog"), item.label);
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
  return items.filter(item => !item.hidden).map((item, index) => {
    const key = controlEntryKey(item, index);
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
    return <div key={key} className={unit ? "qk-toolbar__unit" : "qk-layout-contents"}
      data-qk-toolbar-unit={unit ? (group ? toolbarCollapseKey(group, item, index) : key) : undefined}>{sized}</div>;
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
