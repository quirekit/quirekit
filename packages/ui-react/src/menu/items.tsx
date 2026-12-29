import { useMemo } from "react";
import { controlEntryKey, projectQuireKitMenu, menuDescription, fileSubmenuSize, menuHasIcons, type QuireKitMenuEntry } from "@quirekit/ui/shared";
import { QuireFileIcon } from "../display/identity/file-icon";
import { QuireIcon } from "../providers/icon";
import { Disclosure, QuireMenuCheckboxItem, QuireMenuGroup, QuireMenuItem, QuireMenuRadioGroup, QuireMenuRadioItem, QuireMenuSeparator } from "./rows";
import { QuireMenuSubmenu } from "./submenu";
import type { QuireMenuItemsProps } from "./types";

/** @param entry - Menu row. @returns Its icon, if it has one. */
function menuIcon({ icon, iconData }: QuireKitMenuEntry) {
  return (icon || iconData) && <QuireIcon {...icon && { name: icon }} {...iconData && { data: iconData }} />;
}

/** @param props - Ordered menu tree and events. @returns Keyboard-navigable entries. */
export function QuireMenuItems(props: QuireMenuItemsProps) {
  const { items: entries, projected, aligned = false, closeOnSelect, onSelect, renderLeading, contentProps } = props;
  const items = useMemo(() => projected ? entries : projectQuireKitMenu(entries), [entries, projected]);
  const inset = aligned || menuHasIcons(items);
  return items.map((item, index) => {
    const key = controlEntryKey(item, index);
    const { value, label, kind, disabled, children = [], tone } = item;
    const branch = <QuireMenuItems {...props} projected aligned={kind === "group" && inset} items={children} />;
    if (kind === "separator") return <QuireMenuSeparator key={key} />;
    if (kind === "group") return <QuireMenuGroup key={key} label={label}>{branch}</QuireMenuGroup>;
    if (kind === "radio-group") {
      return <QuireMenuRadioGroup key={key} label={label} value={item.selectedValue ?? ""} onValueChange={onSelect}>
        {children.map(option => <QuireMenuRadioItem key={option.value} value={option.value} title={option.reason}
          aria-description={[option.suffix, option.disabled && option.reason].filter(Boolean).join(" · ") || undefined} disabled={disabled || option.disabled} inset={inset} shortcut={option.shortcut} closeOnSelect={option.closeOnSelect}
          trailing={!option.shortcut?.length && option.suffix}
          leading={renderLeading?.(option) ?? menuIcon(option)}>{option.label}</QuireMenuRadioItem>)}
      </QuireMenuRadioGroup>;
    }
    const leading = renderLeading?.(item) ?? (item.fileKind
      ? <QuireFileIcon kind={item.fileKind} size={16} className={disabled ? "opacity-50" : ""} />
      : menuIcon(item));
    if (kind === "submenu" && !disabled) {
      return <QuireMenuSubmenu key={key} {...fileSubmenuSize(item)} contentProps={contentProps} trigger={label} inset={inset} tone={tone} leading={leading}>
        {branch}
      </QuireMenuSubmenu>;
    }
    const row = { value, disabled, inset, leading, tone, shortcut: item.shortcut, title: item.reason };
    if (item.checked !== undefined) {
      return <QuireMenuCheckboxItem key={key} {...row} aria-description={disabled ? item.reason : undefined} checked={item.checked} closeOnSelect={item.closeOnSelect}
        onCheckedChange={() => onSelect?.(value)}>{label}</QuireMenuCheckboxItem>;
    }
    const description = menuDescription(item);
    const suffix = !item.shortcut?.length && item.suffix;
    return <QuireMenuItem {...row} description={description} wrap={!!(description || item.fileKind || suffix)}
      aria-label={description || item.fileKind ? label : undefined}
      aria-description={[description, item.fileKind && suffix].filter(Boolean).join(" · ") || undefined} key={key} closeOnSelect={item.closeOnSelect ?? closeOnSelect}
      trailing={kind === "submenu" || item.disclosure ? <Disclosure /> : suffix} onSelect={() => onSelect?.(value)}>{label}</QuireMenuItem>;
  });
}
