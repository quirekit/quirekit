import { Menu } from "@ark-ui/react/menu";
import type { ComponentPropsWithRef } from "react";
import { withRef } from "../shared/react";
import { QuireKbd } from "../kbd/kbd";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import type { QuireMenuGroupProps, QuireMenuCheckboxItemProps, QuireMenuItemProps, QuireMenuRadioGroupProps } from "./types";

/** @returns Disclosure mark for live and disabled branches. */
export function Disclosure() {
  return <span className="qk-menu__disclosure" aria-hidden="true">
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
      <path d="m6 3.5 4.5 4.5L6 12.5" />
    </svg>
  </span>;
}

/** @param props - Visual and machine inputs. @param option - Reserve selection column. @returns Ark row props. */
function rowProps({
  leading, inset, wrap, description, trailing, children, shortcut, tone = "neutral", className, closeOnSelect, ...props
}: QuireMenuItemProps, option = false) {
  const label = <Menu.ItemText className="qk-menu__label" data-wrap={wrap ? "" : undefined}>{children}</Menu.ItemText>;
  return {
    ...props, closeOnSelect: closeOnSelect ?? !option, className: cx("qk-menu__item", className),
    "data-tone": tone, "data-wrap": wrap ? "" : undefined, "data-described": description ? "" : undefined,
    children: <>
      {(leading || inset) && <span className={cx(option && "qk-menu__leading", "qk-menu__indicator")} aria-hidden="true">{leading}</span>}
      {description ? <span className="qk-menu__copy">{label}<span className="qk-menu__description">{description}</span></span> : label}
      {trailing ? <span className="qk-menu__trailing" aria-hidden="true">{trailing}</span> : !!shortcut?.length &&
        <span className="qk-menu__shortcut"><QuireKbd keys={typeof shortcut === "string" ? [shortcut] : shortcut} size="xs" /></span>}
      {option && <span className="qk-menu__selection-indicator qk-menu__indicator" data-disabled={props.disabled || undefined} aria-hidden="true">
        <Menu.ItemIndicator>
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="m3.5 8.2 2.7 2.7 6.3-6.2" />
          </svg>
        </Menu.ItemIndicator>
      </span>}
    </>
  };
}

/** @param props - Action. @returns A leaf menu item. */
export function QuireMenuItem(props: QuireMenuItemProps) {
  return <Menu.Item {...rowProps(props)} />;
}

/** @param props - Toggle state and row. @returns A checkable option. */
export function QuireMenuCheckboxItem({ checked, defaultChecked = false, onCheckedChange, ...props }: QuireMenuCheckboxItemProps) {
  const [active, change] = useControllable(checked, defaultChecked, onCheckedChange);
  return <Menu.CheckboxItem {...rowProps(props, true)} checked={active} onCheckedChange={change} />;
}

/** @param props - Radio row. @returns A grouped option. */
export function QuireMenuRadioItem(props: QuireMenuItemProps) {
  return <Menu.RadioItem {...rowProps(props, true)} />;
}

/** @param props - Selection and options. @returns A single-choice menu group. */
export function QuireMenuRadioGroup({ label, children, className, value, defaultValue = "", onValueChange, ...props }: QuireMenuRadioGroupProps) {
  const [current, change] = useControllable(value, defaultValue, onValueChange);
  return <Menu.RadioItemGroup {...props} className={cx("qk-menu__group", className)} value={current} onValueChange={event => change(event.value)}>
    {label && <Menu.ItemGroupLabel className="qk-menu__group-label">{label}</Menu.ItemGroupLabel>}{children}
  </Menu.RadioItemGroup>;
}

/** @param props - Heading and rows. @returns An accessible action group. */
export const QuireMenuGroup = /* @__PURE__ */ withRef(function QuireMenuGroup({ label, leading, trailing, inset, children, className, ...props }: QuireMenuGroupProps) {
  const slotted = leading != null || trailing != null;
  return <Menu.ItemGroup {...props} className={cx("qk-menu__group", className)}>
    {label && <Menu.ItemGroupLabel className={cx("qk-menu__group-label", inset && "qk-menu__group-label--inset",
      slotted && "qk-menu__group-label--slotted")}>
      {slotted ? <>
        {leading != null && <span className="qk-menu__group-leading" aria-hidden="true">{leading}</span>}
        <span className="qk-menu__group-text">{label}</span>
        {trailing != null && <span className="qk-menu__trailing">{trailing}</span>}
      </> : label}
    </Menu.ItemGroupLabel>}{children}
  </Menu.ItemGroup>;
});

/** @param props - Native separator attributes. @returns A group boundary. */
export const QuireMenuSeparator = /* @__PURE__ */ withRef(function QuireMenuSeparator({ className, ...props }: ComponentPropsWithRef<"hr">) {
  return <Menu.Separator {...props} className={cx("qk-menu__separator", className)} />;
});
