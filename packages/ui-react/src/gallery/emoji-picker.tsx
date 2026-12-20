import {
  createEmojiNavigation, createEmojiSections, createQuireEmojiCatalog, createQuireEmojiGroups, filterQuireEmojis,
  type QuireKitEmojiItem, type QuireKitPresetGalleryItemSlotProps
} from "@quirekit/ui/shared";
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { withRef } from "../shared/react";
import { QuireEmptyState } from "../display/feedback/empty-state";
import { QuireInput } from "../fields/text/input";
import { QuireScrollArea } from "../navigation/panes/scroll-area";
import type { QuireScrollAreaHandle } from "../navigation/panes/types";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import { QuireToolbarToggle } from "../toolbar/item";
import { QuireToolbar } from "../toolbar/toolbar";
import { QuirePresetGallery } from "./preset-gallery";
import type { QuireEmojiPickerProps } from "./types";

/** @param item - Catalog choice. @returns A flat gallery item with grouping owned by its section. */
function option({ value, label }: QuireKitEmojiItem) {
  return { value, label };
}

/** @param state - Named gallery choice. @returns Its exact Unicode sequence. */
function glyph({ item }: QuireKitPresetGalleryItemSlotProps) {
  return <span className="qk-emoji-picker__glyph">{item.value}</span>;
}

/** @param props - Searchable catalog, shortcuts and insertion callbacks. @returns One continuously scrolling emoji panel. */
export const QuireEmojiPicker = /* @__PURE__ */ withRef(function QuireEmojiPicker(props: QuireEmojiPickerProps) {
  const {
    value, defaultValue = null, onSelect, onValueChange, items, groups, common, recent, label, disabled = false,
    autofocus = false, autoFocus = autofocus, onKeyDown, className, ...root
  } = props;
  const text = useQuireKitMessages("emojiPicker");
  const [selection, request] = useControllable(value, defaultValue);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<string>();
  const area = useRef<QuireScrollAreaHandle>(null);
  const content = useRef<HTMLDivElement>(null);
  const keys = useRef<readonly string[]>([]);
  const pending = useRef<string | null>(null);
  const [navigation] = useState(() => createEmojiNavigation(
    () => area.current, () => content.current, () => keys.current, setActive
  ));
  const searching = Boolean(query.trim());
  const catalog = useMemo(() => filterQuireEmojis(items ?? createQuireEmojiCatalog(text), ""), [items, text]);
  const sections = useMemo(() => createEmojiSections(catalog, groups ?? createQuireEmojiGroups(text), text, common, recent)
    .map(section => ({ ...section, items: section.items.map(option) })), [catalog, groups, text, common, recent]);
  const title = searching ? text.results : text.label;

  useLayoutEffect(() => {
    keys.current = searching ? [] : sections.map(section => section.key);
    navigation.refresh();
  }, [navigation, searching, sections]);
  useLayoutEffect(() => {
    navigation.mount();
    return navigation.destroy;
  }, [navigation]);
  // A category jump requested during a search must wait for the section nodes to return.
  useLayoutEffect(() => {
    const key = pending.current;
    pending.current = null;
    if (key !== null) navigation.jump(key);
    else area.current?.scrollTo({ top: 0, behavior: "instant" });
    navigation.refresh();
  }, [navigation, query]);

  const select = useCallback((next: string) => {
    const item = catalog.find(entry => entry.value === next);
    if (!item || disabled) return;
    request(next);
    onValueChange?.(next);
    onSelect?.(item);
  }, [catalog, disabled, request, onValueChange, onSelect]);

  /** @param key - Category to scroll into view without inserting anything. */
  function changeCategory(key: string): void {
    if (disabled) return;
    if (!query) navigation.jump(key);
    else {
      pending.current = key;
      setQuery("");
    }
  }

  // Scrolling only updates category toggles; keep all emoji grids mounted and out of that render path.
  const galleries = useMemo(() => {
    const grid = {
      presentation: "icons" as const, maxColumns: 10, minItemWidth: "28px", hideLabel: true,
      disabled, value: selection, onSelect: select, renderPreview: glyph
    };
    if (searching || !sections.length) return <>
      <p className="qk-emoji-picker__heading" aria-live="polite">{title}</p>
      <QuirePresetGallery {...grid} label={title} items={filterQuireEmojis(catalog, query).map(option)}
        empty={<QuireEmptyState title={text.empty} size="sm" />} />
    </>;
    return sections.map(section => <section key={section.key} ref={element => { navigation.register(section.key, element); }}
      className="qk-emoji-picker__section" data-emoji-section={section.key}>
      <h3 className="qk-emoji-picker__heading">{section.label}</h3>
      <QuirePresetGallery {...grid} label={section.label} items={section.items} />
    </section>);
  }, [catalog, navigation, sections, searching, query, disabled, selection, select, text.empty, title]);

  return <section {...root} className={cx("qk-emoji-picker", className)} aria-label={label ?? text.label}
    onKeyDown={event => { event.stopPropagation(); onKeyDown?.(event); }}>
    <div className="qk-emoji-picker__search">
      <QuireInput value={query} onValueChange={setQuery} width="100%" disabled={disabled} autoFocus={autoFocus}
        aria-label={text.search} placeholder={text.search} leading={<QuireIcon name="search" />} />
    </div>
    <QuireScrollArea ref={area} className="qk-emoji-picker__results" scrollbarVisibility="always" onScroll={navigation.sync}>
      <div ref={content} className="qk-emoji-picker__content">{galleries}</div>
    </QuireScrollArea>
    <div className="qk-emoji-picker__categories">
      <QuireToolbar label={text.categories} variant="plain" align="center" overflow="scroll" className="w-full">
        {sections.map(section => <QuireToolbarToggle key={section.key} data-emoji-category={section.key}
          label={section.label} pressed={!searching && section.key === (active ?? sections[0]?.key)} disabled={disabled}
          onActivate={() => changeCategory(section.key)}><QuireIcon name={section.icon} /></QuireToolbarToggle>)}
      </QuireToolbar>
    </div>
  </section>;
});
