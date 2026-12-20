import { createGridCollection, createListCollection } from "@ark-ui/react/collection";
import { Listbox, useListbox, useListboxContext } from "@ark-ui/react/listbox";
import {
  filterListboxSelection, groupListboxItems, guardListboxActivation, listboxCollectionOptions,
  withListboxGridLoop, type QuireKitListboxItem
} from "@quirekit/ui/shared";
import { Fragment, useId, useMemo, type CSSProperties, type KeyboardEvent } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { useControllable } from "../../shared/state";
import type { QuireListboxProps } from "./types";

/** @param props - One visible choice. @returns A labelled option that keeps focus on the listbox. */
function Option(props: {
  item: QuireKitListboxItem; itemClass: QuireListboxProps["itemClass"];
  renderItem: QuireListboxProps["renderItem"]; select: (value: string) => void;
}) {
  const { item, itemClass, renderItem, select } = props;
  const listbox = useListboxContext();
  const state = listbox.getItemState({ item });
  const description = useId();
  return <Listbox.Item item={item} className={cx("qk-listbox__item", itemClass)}
    aria-label={item.label} aria-describedby={item.description ? description : undefined}
    data-focus-visible={state.focusVisible ? "" : undefined}
    onMouseDownCapture={event => {
      if (event.defaultPrevented || event.button !== 0 || state.disabled) return;
      const id = listbox.getContentProps().id;
      if (id) event.currentTarget.ownerDocument.getElementById(id)?.focus({ preventScroll: true });
    }}
    onClick={event => {
      if (!event.defaultPrevented && event.button === 0 && !state.disabled) select(item.value);
    }}>
    {renderItem ? renderItem({
      item, selected: state.selected, highlighted: listbox.highlightedValue === item.value, disabled: state.disabled
    }) : <>
      <span className="qk-listbox__item-copy">
        <Listbox.ItemText className="qk-listbox__item-label">{item.label}</Listbox.ItemText>
        {item.description && <span className="qk-listbox__item-description" aria-hidden="true">{item.description}</span>}
      </span>
      <span className="qk-listbox__indicator" aria-hidden="true">
        {state.selected && <QuireIcon name="check" size={16} />}
      </span>
    </>}
    {item.description && <span id={description} className="qk-listbox__visually-hidden">{item.description}</span>}
  </Listbox.Item>;
}

/** @param props - Choices, selection policy and renderers. @returns A keyboard-navigable listbox. */
export const QuireListbox = /* @__PURE__ */ withRef(function QuireListbox(props: QuireListboxProps) {
  const {
    items, label, value, defaultValue = [], highlightedValue, defaultHighlightedValue, selectionMode = "single",
    layout = "list", columnCount = 1, maxHeight, disabled = false, loopFocus = false, typeahead = true, selectOnHighlight = false,
    deselectable = false, disallowSelectAll = false, hideLabel = false, itemClass, contentClass, density = "regular",
    renderGroupLabel, renderItem, empty, onSelect, onValueChange, onHighlightChange, className, ...root
  } = props;
  const text = useQuireKitMessages("listbox");
  const [selection, request] = useControllable(value, defaultValue);
  const groups = useMemo(() => groupListboxItems(items), [items]);
  const collection = useMemo(() => {
    const options = listboxCollectionOptions(groups.flatMap(group => group.items), layout, columnCount);
    return layout === "list" ? createListCollection(options)
      : withListboxGridLoop(createGridCollection({ ...options, columnCount }), loopFocus);
  }, [groups, layout, columnCount, loopFocus]);
  const initial = defaultHighlightedValue ?? selection.find(id =>
    collection.has(id) && !collection.getItemDisabled(collection.find(id)));
  const listbox = useListbox({
    collection, value: [...selection], highlightedValue, defaultHighlightedValue: initial,
    selectionMode, disabled, loopFocus, typeahead, selectOnHighlight, deselectable, disallowSelectAll,
    onValueChange: details => {
      const next = filterListboxSelection(details.value, selection, items);
      request(next);
      onValueChange?.(next, { value: next, items: details.items.filter(item => next.includes(item.value)) });
    },
    onHighlightChange: details => onHighlightChange?.(details.highlightedValue, details)
  });

  /** @param id - Explicitly activated item, independent of whether the model changed. */
  function select(id: string): void {
    if (!disabled && selectionMode === "single") onSelect?.(id);
  }

  /** @param event - Activation captured before the listbox handles it a second time. */
  function guard(event: KeyboardEvent<HTMLDivElement>): void {
    const item = collection.find(listbox.highlightedValue);
    const accepted = guardListboxActivation(event.nativeEvent, disabled, !!item && collection.getItemDisabled(item));
    if (!accepted || !item || selectionMode !== "single") return;
    event.preventDefault();
    event.stopPropagation();
    listbox.selectValue(item.value);
    select(item.value);
  }

  return <Listbox.RootProvider {...root} value={listbox} className={cx("qk-listbox", className)}>
    <Listbox.Label className={cx("qk-listbox__label", hideLabel && "qk-listbox__visually-hidden")}>{label}</Listbox.Label>
    <Listbox.Content className={cx("qk-listbox__content", "qk-listbox__content--" + layout, "qk-listbox__content--" + density, contentClass)}
      style={{ "--qk-listbox-columns": columnCount, maxHeight } as CSSProperties} tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled || undefined} data-highlight-empty={listbox.highlightedValue === null ? "" : undefined}
      onKeyDownCapture={guard}>
      {groups.map(group => {
        const options = group.items.map(item => <Option key={item.value} item={item} itemClass={itemClass}
          renderItem={renderItem} select={select} />);
        if (group.label === undefined) return <Fragment key="ungrouped">{options}</Fragment>;
        const id = "group:" + encodeURIComponent(group.label);
        return <Listbox.ItemGroup key={id} id={id} className="qk-listbox__group">
          <Listbox.ItemGroupLabel className="qk-listbox__group-label">
            {renderGroupLabel ? renderGroupLabel(group) : group.label}
          </Listbox.ItemGroupLabel>
          {options}
        </Listbox.ItemGroup>;
      })}
    </Listbox.Content>
    {!items.length && <div className="qk-listbox__empty">{empty ?? text.empty}</div>}
  </Listbox.RootProvider>;
});
