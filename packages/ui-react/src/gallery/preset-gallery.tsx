import {
  navigatePresetGallery, normalizePresetGalleryColumns, observePresetGalleryGrid, presetGalleryMinimumWidth,
  type QuireKitPresetGalleryItemSlotProps
} from "@quirekit/ui/shared";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { QuireEmptyState } from "../display/feedback/empty-state";
import { QuireListbox } from "../navigation/listbox/listbox";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import { QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "../tooltip/tooltip";
import type { QuirePresetGalleryProps } from "./types";

/** @param state - Option state for a decorative preview. @param render - Consumer preview. @returns Preview content. */
function preview(state: QuireKitPresetGalleryItemSlotProps, render: QuirePresetGalleryProps["renderPreview"]) {
  return render ? render(state) : <span className="qk-preset-gallery__sample">Aa</span>;
}

/** @param props - Presets, layout constraints and selection policy. @returns A responsive grid with a single selection. */
export function QuirePresetGallery(props: QuirePresetGalleryProps) {
  const {
    label, items, hideLabel = false, presentation = "cards", value, defaultValue = null, highlightedValue, disabled = false,
    maxColumns = 4, maxHeight, minItemWidth, reserveColumns, onValueChange, onHighlightChange, onSelect, renderActions, renderPreview, empty,
    itemDraggable = false, onItemDragstart, className, style, ...rest
  } = props;
  const [selected, select] = useControllable(value, defaultValue, onValueChange);
  const [highlighted, highlight] = useControllable(highlightedValue, null, onHighlightChange);
  const text = useQuireKitMessages("presetGallery");
  const placeholder = empty ?? <QuireEmptyState title={text.empty} size="sm" />;
  const root = useRef<HTMLDivElement>(null);
  const management = useRef<HTMLDivElement>(null);
  const id = useId();
  const icons = presentation === "icons";
  const actions = !icons && !!renderActions;
  const minimum = minItemWidth ?? (icons ? "28px" : presetGalleryMinimumWidth);
  const maximum = normalizePresetGalleryColumns(maxColumns);
  const [columns, setColumns] = useState(1);

  useLayoutEffect(() => observePresetGalleryGrid(root.current, setColumns),
    [actions, icons, maximum, minimum, reserveColumns, items.length]);

  /** @param state - Listbox option. @returns A labelled card or a compact tooltip trigger. */
  function renderItem(state: QuireKitPresetGalleryItemSlotProps) {
    const { item } = state;
    const selected = state.selected ? "" : undefined;
    const content = <div className={cx("qk-preset-gallery__preview", icons && "qk-preset-gallery__preview--icon")}
      aria-hidden="true" data-selected={selected}>{preview(state, renderPreview)}</div>;
    return <>
      {icons ? <QuireTooltipRoot placement="bottom" disabled={state.disabled}>
        <QuireTooltipTrigger asChild>{content}</QuireTooltipTrigger>
        <QuireTooltipContent content={item.label} />
      </QuireTooltipRoot> : content}
      <span className={icons ? "qk-listbox__visually-hidden" : "qk-preset-gallery__label"} data-selected={selected}>{item.label}</span>
      {!icons && item.description && <span className="qk-preset-gallery__description">{item.description}</span>}
    </>;
  }

  return <div {...rest} ref={root} className={cx("qk-preset-gallery", icons && "qk-preset-gallery--icons", className)}
    style={{
      "--qk-preset-gallery-repeat": reserveColumns ? "auto-fill" : undefined,
      "--qk-preset-gallery-min-width": minimum, "--qk-preset-gallery-max-columns": maximum, ...style
    } as CSSProperties}>
    {actions ? <div ref={management} className="qk-preset-gallery__management" role="group" aria-labelledby={id}>
      <p id={id} className={cx("qk-preset-gallery__heading", hideLabel && "qk-listbox__visually-hidden")}>{label}</p>
      <div className="qk-preset-gallery__grid qk-preset-gallery__grid--actions" style={maxHeight ? { maxHeight, overflowY: "auto" } : undefined}>
        {items.map((item, index) => {
          const state = { item, selected: item.value === selected, highlighted: item.value === highlighted,
            disabled: disabled || item.disabled === true };
          const description = item.description ? id + "-" + index + "-description" : undefined;
          const draggable = itemDraggable && !state.disabled;
          return <div key={item.value} className="qk-preset-gallery__card">
            <button type="button" className="qk-preset-gallery__select" aria-label={item.label} aria-pressed={state.selected}
              aria-describedby={description} disabled={state.disabled}
              draggable={draggable || undefined}
              onDragStart={draggable ? event => onItemDragstart?.(event, item.value) : undefined}
              onFocus={() => highlight(item.value)}
              onKeyDown={event => {
                if (management.current) navigatePresetGallery(event.nativeEvent, management.current, index, columns, disabled);
              }}
              onClick={event => {
                if (event.defaultPrevented || event.button !== 0 || state.disabled) return;
                if (!state.selected) select(item.value);
                onSelect?.(item.value);
              }}>
              <span className="qk-preset-gallery__card-heading">
                <QuireIcon name="check" className="qk-preset-gallery__check" data-selected={state.selected ? "" : undefined} />
                <span className="qk-preset-gallery__label" data-selected={state.selected ? "" : undefined}>{item.label}</span>
              </span>
              <span className="qk-preset-gallery__preview" aria-hidden="true">{preview(state, renderPreview)}</span>
              {item.description && <span id={description} className="qk-preset-gallery__description">{item.description}</span>}
            </button>
            <div className="qk-preset-gallery__actions">{renderActions(state)}</div>
          </div>;
        })}
      </div>
      {!items.length && placeholder}
    </div> : <QuireListbox label={label} hideLabel={hideLabel} items={items} value={selected === null ? [] : [selected]}
      disabled={disabled} layout="grid" columnCount={columns} maxHeight={maxHeight} contentClass="qk-preset-gallery__grid"
      itemClass={cx("qk-preset-gallery__item", icons && "qk-preset-gallery__item--icon")}
      {...(highlightedValue !== undefined && { highlightedValue })} onHighlightChange={next => onHighlightChange?.(next)}
      onValueChange={next => { if ((next[0] ?? null) !== selected) select(next[0] ?? null); }}
      onSelect={key => onSelect?.(key)} renderItem={renderItem} empty={placeholder} />}
  </div>;
}
