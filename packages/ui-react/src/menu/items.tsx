import { useMemo } from "react";
import { projectQuireKitMenu, menuDescription, fileSubmenuSize } from "@quirekit/ui/shared";
import { QuireFileIcon } from "../display/identity/file-icon";
import { QuireIcon } from "../providers/icon";
import { Disclosure, QuireMenuCheckboxItem, QuireMenuGroup, QuireMenuItem, QuireMenuRadioGroup, QuireMenuRadioItem, QuireMenuSeparator } from "./rows";
import { QuireMenuSubmenu } from "./submenu";
import type { QuireMenuItemsProps } from "./types";

/** @param props - Ordered menu tree and events. @returns Keyboard-navigable entries. */
export function QuireMenuItems(props: QuireMenuItemsProps) {
  const { items: entries, projected, closeOnSelect, onSelect, renderLeading, contentProps } = props;
  const items = useMemo(() => projected ? entries : projectQuireKitMenu(entries), [entries, projected]);
  const inset = items.some(entry => !!(entry.icon || entry.fileKind));
  return items.map(item => {
    const { value, label, kind, disabled, children = [], tone } = item;
    const branch = <QuireMenuItems {...props} projected items={children} />;
    if (kind === "separator") return <QuireMenuSeparator key={value} />;
    if (kind === "group") return <QuireMenuGroup key={value} label={label}>{branch}</QuireMenuGroup>;
    if (kind === "radio-group") {
      const align = children.some(entry => !!entry.icon);
      return <QuireMenuRadioGroup key={value} label={label} value={item.selectedValue ?? ""} onValueChange={onSelect}>
        {children.map(option => <QuireMenuRadioItem key={option.value} value={option.value} title={option.reason}
          aria-description={option.disabled ? option.reason : undefined} disabled={disabled || option.disabled} inset={align} shortcut={option.shortcut} closeOnSelect={option.closeOnSelect}
          leading={renderLeading?.(option) ?? (option.icon && <QuireIcon name={option.icon} />)}>{option.label}</QuireMenuRadioItem>)}
      </QuireMenuRadioGroup>;
    }
    const leading = renderLeading?.(item) ?? (item.fileKind
      ? <QuireFileIcon kind={item.fileKind} size={16} className={disabled ? "opacity-50" : ""} />
      : item.icon && <QuireIcon name={item.icon} />);
    if (kind === "submenu" && !disabled) {
      return <QuireMenuSubmenu key={value} {...fileSubmenuSize(item)} contentProps={contentProps} trigger={label} inset={inset} tone={tone} leading={leading}>
        {branch}
      </QuireMenuSubmenu>;
    }
    const row = { value, disabled, inset, leading, tone, shortcut: item.shortcut, title: item.reason };
    if (item.checked !== undefined) {
      return <QuireMenuCheckboxItem key={value} {...row} aria-description={disabled ? item.reason : undefined} checked={item.checked} closeOnSelect={item.closeOnSelect}
        onCheckedChange={() => onSelect?.(value)}>{label}</QuireMenuCheckboxItem>;
    }
    const description = menuDescription(item);
    const suffix = !item.shortcut?.length && item.suffix;
    return <QuireMenuItem {...row} description={description} wrap={!!(description || item.fileKind || suffix)}
      aria-label={description || item.fileKind ? label : undefined}
      aria-description={[description, item.fileKind && suffix].filter(Boolean).join(" · ") || undefined} key={value} closeOnSelect={item.closeOnSelect ?? closeOnSelect}
      trailing={kind === "submenu" ? <Disclosure /> : suffix} onSelect={() => onSelect?.(value)}>{label}</QuireMenuItem>;
  });
}
