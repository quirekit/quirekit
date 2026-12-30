import { defaultControlSize, focusFieldSurface } from "@quirekit/ui/shared";
import { Combobox } from "@ark-ui/react/combobox";
import { useContext, Fragment } from "react";
import { withRef } from "../../shared/react";
import { ModalOwner, Overlay, useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { useModalOwner } from "../../providers/modal";
import { ThemePortal } from "../../providers/portal";
import { useSurfaceDepth } from "../../providers/surface";
import { cx } from "../../shared/classes";
import { useComboboxModel } from "./model";
import type { QuireComboboxProps } from "./types";

/** @param props - Searchable choices, independent selection and draft text. @returns One semantic native form field. */
export const QuireCombobox = /* @__PURE__ */ withRef(function QuireCombobox(props: QuireComboboxProps) {
  const state = useComboboxModel(props);
  const { label, size = defaultControlSize, width = "200px", variant = "outline", showSearchIcon = true, clearable = true,
    border = "none", placement = "bottom-start", contentWidth, contentDensity = size !== "lg" && size !== "xl" ? "compact" : "regular",
    placeholder, allowCustomValue = false, openOnClick = true, form, name, className, contentProps,
    renderItem, renderGroupLabel, empty, loading, loadingContent, portalled = true, portalTarget } = props;
  const text = useQuireKitMessages("combobox");
  const { strategy } = useContext(Overlay);
  const modal = useContext(ModalOwner);
  const depth = useSurfaceDepth();
  const owner = useModalOwner();
  const aria = Object.fromEntries(Object.entries(props).filter(([key]) => key.startsWith("aria-")));
  return <Combobox.Root collection={state.collection} form={form} value={state.selected == null ? [] : [state.selected]}
    {...(props.id && { ids: { input: props.id } })} inputValue={state.display} open={owner.ready && state.open} placeholder={placeholder ?? text.placeholder}
    disabled={state.disabled} invalid={state.invalid} readOnly={state.readOnly} allowCustomValue={allowCustomValue}
    openOnClick={openOnClick} openOnChange closeOnSelect selectionBehavior="replace" inputBehavior="autohighlight" loopFocus
    lazyMount unmountOnExit positioning={{ placement, gutter: 4, sameWidth: contentWidth === undefined, ...(strategy && { strategy }) }}
    className={cx("qk-combobox", className)} onOpenChange={details => { if (owner.ready) state.show(details.open); }}
    onInputValueChange={details => state.type(details.inputValue)} onValueChange={details => state.change(details.value[0])}>
    <Combobox.Label className="qk-combobox__label">{label}</Combobox.Label>
    <Combobox.Control onMouseDown={event => focusFieldSurface(event)} style={{ width }} className={"qk-combobox__control qk-combobox__control--" + size} data-variant={variant}>
      {showSearchIcon && <span aria-hidden="true" className="qk-combobox__search-icon"><QuireIcon name="search" size={16} /></span>}
      <Combobox.Input {...aria} ref={state.input} required={false} aria-required={state.required || undefined} className="qk-combobox__input" />
      {clearable && <span className="qk-field-action__slot">
        {!!state.display && !state.readOnly && <Combobox.ClearTrigger aria-label={text.clear} className="qk-field-action qk-combobox__clear-trigger">
          <QuireIcon name="close" size={12} />
        </Combobox.ClearTrigger>}
      </span>}
      <Combobox.Trigger aria-label={label ? text.open + " · " + label : text.open} className="qk-combobox__trigger"><QuireIcon name="chevronDown" size={16} /></Combobox.Trigger>
    </Combobox.Control>
    <ThemePortal portalled={portalled} {...(portalTarget && { portalTarget })}>
      <Combobox.Positioner className={cx("qk-combobox__positioner", modal && "qk-combobox__positioner--modal")} style={depth}>
        <Combobox.Content {...contentProps} style={{ width: contentWidth ?? width, ...contentProps?.style }}
          className={cx("qk-combobox__content", "qk-combobox__content--" + contentDensity, "qk-combobox__content--border-" + border, contentProps?.className)}>
          {loading ? <div className="qk-combobox__status" role="status">{loadingContent ?? text.loading}</div> :
            <Combobox.List className="qk-combobox__list"
              // Keep the input focused on mouse down. Cancelling touch pointerdown can suppress WebKit's click.
              onPointerDown={event => { if (event.pointerType === "touch") event.stopPropagation(); }}
              onMouseDown={event => { if (event.button === 0) event.preventDefault(); }}>
              <Combobox.Empty className="qk-combobox__status">{empty ?? text.empty}</Combobox.Empty>
              {state.groups.map(group => {
                const choices = group.items.map(item => <Combobox.Item key={item.value} item={item} className="qk-combobox__item">
                  <Combobox.ItemText className="qk-combobox__item-text">
                    {renderItem ? renderItem(item) : <>
                      <span className="qk-combobox__item-label">{item.label}</span>
                      {item.description && <span className="qk-combobox__item-description">{item.description}</span>}
                    </>}
                  </Combobox.ItemText>
                  <Combobox.ItemIndicator className="qk-combobox__item-indicator"><QuireIcon name="check" size={16} /></Combobox.ItemIndicator>
                </Combobox.Item>);
                return group.label === undefined ? <Fragment key="ungrouped">{choices}</Fragment> :
                  <Combobox.ItemGroup key={"group:" + group.label} className="qk-combobox__group">
                    <Combobox.ItemGroupLabel className="qk-combobox__group-label">
                      {renderGroupLabel ? renderGroupLabel(group) : group.label}
                    </Combobox.ItemGroupLabel>
                    {choices}
                  </Combobox.ItemGroup>;
              })}
            </Combobox.List>}
        </Combobox.Content>
      </Combobox.Positioner>
    </ThemePortal>
    <input type="hidden" name={name} form={form} value={state.selected ?? ""} disabled={state.disabled} />
  </Combobox.Root>;
});
