import { Select, createListCollection } from "@ark-ui/react/select";
import { selectDefaults, chordText, keyLabel, selectSurface } from "@quirekit/ui/shared";
import { useContext, useId, useMemo, type CSSProperties } from "react";
import { Orientation } from "../toolbar/navigation";
import { cx } from "../shared/classes";
import { withRef } from "../shared/react";
import { ModalOwner, Overlay, useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { ThemePortal } from "../providers/portal";
import { useSurfaceDepth } from "../providers/surface";
import type { QuireSelectProps } from "./types";

/** @param props - Single-value select and optional custom rendering. @returns A labelled trigger, listbox and native field. */
export const QuireSelect = /* @__PURE__ */ withRef(function QuireSelect({ items, label, value, defaultValue, onValueChange, onOpenChange,
  placeholder, variant = selectDefaults.variant, size = selectDefaults.size, width = selectDefaults.width, contentWidth, contentDensity, border,
  placement = selectDefaults.placement, portalled = selectDefaults.portalled, portalTarget, layerOffset, contentProps,
  leading, renderItem, style, dir, id, toolbarItem, ...root }: QuireSelectProps) {
  const itemId = useId();
  const orientation = useContext(Orientation);
  const roving = toolbarItem && orientation === "horizontal";
  const text = useQuireKitMessages("select");
  const modal = useContext(ModalOwner);
  const { strategy } = useContext(Overlay);
  const depth = useSurfaceDepth();
  const view = selectSurface({ size, contentDensity, border, layerOffset }, modal);
  const collection = useMemo(() => createListCollection({
    items: [...items],
    itemToString: item => item.label,
    itemToValue: item => item.value,
    isItemDisabled: item => item.disabled === true
  }), [items]);

  // Preserve Ark's form-reset behavior by delegating ownership in uncontrolled mode.
  const selection = value === undefined
    ? { defaultValue: defaultValue === undefined ? [] : [defaultValue] }
    : { value: value === null ? [] : [value] };
  return <Select.Root {...root} {...(id && { id })} {...selection} {...(dir === "rtl" || dir === "ltr" ? { dir } : {})}
    collection={collection} className={cx("qk-layout-relative", root.className)} style={{ width, ...style }} lazyMount unmountOnExit closeOnSelect
    positioning={{ placement, gutter: 4, sameWidth: contentWidth === undefined, ...(strategy && { strategy }) }}
    onValueChange={details => onValueChange?.(details.value[0])} onOpenChange={details => onOpenChange?.(details.open)}>
    <Select.Control className="qk-select__control">
      <Select.Trigger {...(roving && { "data-qk-toolbar-item": itemId, "data-qk-toolbar-select": "", tabIndex: -1 })}
        aria-label={label} data-variant={variant} className={"qk-select__trigger qk-select__trigger--" + size}>
        {leading != null && <span className="qk-select__leading" aria-hidden="true">{leading}</span>}
        <Select.ValueText placeholder={placeholder ?? text.placeholder} className="qk-select__value" />
        <Select.Indicator className="qk-select__indicator"><QuireIcon name="chevronDown" /></Select.Indicator>
      </Select.Trigger>
    </Select.Control>
    <ThemePortal portalled={portalled} {...(portalTarget && { portalTarget })}>
      <Select.Positioner style={{ ...depth, ...view.positionerStyle } as CSSProperties} className={view.positionerClass}>
        <Select.Content {...contentProps} className={[view.contentClass, contentProps?.className].filter(Boolean).join(" ")}
          aria-label={label} style={{ ...contentProps?.style, width: contentWidth ?? width }}>
          <Select.List className="qk-select__list">
            {items.map(item => <Select.Item key={item.value} item={item} className="qk-select__item">
              <Select.ItemText className="qk-select__item-label">{renderItem ? renderItem(item) : item.label}</Select.ItemText>
              {!!item.shortcut?.length && <kbd className="qk-select__item-shortcut" aria-label={keyLabel(item.shortcut)}>
                {chordText(item.shortcut)}
              </kbd>}
              <Select.ItemIndicator className="qk-select__item-indicator"><QuireIcon name="check" /></Select.ItemIndicator>
            </Select.Item>)}
          </Select.List>
        </Select.Content>
      </Select.Positioner>
    </ThemePortal>
    <Select.HiddenSelect />
  </Select.Root>;
});
