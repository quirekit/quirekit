import { Combobox, createListCollection } from "@ark-ui/react/combobox";
import { defaultControlSize, filterCommandGroups, focusFieldSurface } from "@quirekit/ui/shared";
import { useImperativeHandle, useMemo, useRef, useState } from "react";
import { withRef } from "../shared/react";
import { QuireButton } from "../button/button";
import { FieldAction } from "../fields/shared/action";
import { QuireDialogContent, QuireDialogRoot, QuireDialogTrigger } from "../dialog/dialog";
import { QuireEmptyState } from "../display";
import { QuireKbd } from "../kbd/kbd";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import type { QuireCommandPaletteProps, QuireCommandPaletteDialogProps, QuireCommandPaletteHandle } from "./types";

const noSelection: string[] = [];

/** @param props - Search policy, ordered groups and action callbacks. @returns An inline, input-owned command list. */
export const QuireCommandPalette = /* @__PURE__ */ withRef(function QuireCommandPalette({ label, search, defaultSearch = "", onSearchChange, size = defaultControlSize, density = "regular",
  placeholder, filter = "local", groups, loading, busy, disabled = false, errorText, autoFocus = false,
  onEscape, onSelect, onRetry, renderLeading, renderTrailing, footer, ref }: QuireCommandPaletteProps) {
  const [query, change] = useControllable(search, defaultSearch, onSearchChange);
  const [highlight, set] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const composing = useRef(false);
  const labels = useQuireKitMessages("commandPalette");
  const visible = useMemo(() => filterCommandGroups(groups, query, filter === "local"), [groups, query, filter]);
  const blocked = disabled || !!loading || !!busy || !!errorText;
  const collection = useMemo(() => createListCollection({
    items: visible.flatMap(group => group.items), itemToValue: item => item.key, itemToString: item => item.label,
    isItemDisabled: item => blocked || !!item.disabled
  }), [visible, blocked]);
  const candidate = collection.find(highlight);
  useImperativeHandle(ref, () => ({ getInputElement: () => input.current, focus: () => input.current?.focus() }), []);
  return <section className={"qk-command-palette qk-command-palette--density-" + density} onKeyDownCapture={event => {
    if (event.key !== "Escape" || event.nativeEvent.isComposing || event.keyCode === 229 || composing.current) return;
    event.preventDefault();
    event.stopPropagation();
    onEscape?.(event.nativeEvent);
  }}>
    <Combobox.Root collection={collection} className="qk-command-palette__root" value={noSelection} inputValue={query}
      highlightedValue={candidate && !collection.getItemDisabled(candidate) ? highlight : ""} open disableLayer disabled={disabled}
      autoFocus={autoFocus} closeOnSelect={false} loopFocus selectionBehavior="preserve" inputBehavior="autohighlight"
      onInputValueChange={event => change(event.inputValue)} onHighlightChange={event => set(event.highlightedValue ?? "")}
      onSelect={({ itemValue }) => {
        const item = collection.find(itemValue);
        if (!blocked && !composing.current && item && !item.disabled) onSelect?.(item);
      }}>
      <Combobox.Label className="sr-only">{label}</Combobox.Label>
      <Combobox.Control onMouseDown={event => focusFieldSurface(event)} className={cx("qk-input", "qk-input--" + size, disabled && "qk-input--disabled", "qk-command-palette__control")}>
        <span className="qk-input__adornment" aria-hidden="true"><QuireIcon name="search" /></span>
        <Combobox.Input ref={input} className="qk-input__field" placeholder={placeholder ?? labels.placeholder}
          onCompositionStart={() => { composing.current = true; }} onCompositionEnd={() => { composing.current = false; }} />
        <span className="qk-field-action__slot">{query && <FieldAction label={labels.clear} disabled={disabled} onPointerDown={e => e.preventDefault()}
          onClick={() => { change(""); input.current?.focus(); }} />}</span>
      </Combobox.Control>
      <div className="qk-command-palette__viewport" aria-busy={loading || busy || undefined}>
        {loading ? <div className="qk-command-palette__state" role="status">{labels.loading}</div> : errorText &&
          <div className="qk-command-palette__state"><p role="alert" className="qk-command-palette__error">{errorText}</p>
            <QuireButton variant="outline" size={size} disabled={disabled} onClick={onRetry}>{labels.retry}</QuireButton></div>}
        <Combobox.Content className="qk-command-palette__results" data-empty={loading || !!errorText || !visible.length || undefined}>
          {visible.map(group => <Combobox.ItemGroup key={group.key} className="qk-command-palette__group">
            <Combobox.ItemGroupLabel className="qk-command-palette__group-label">{group.label}</Combobox.ItemGroupLabel>
            {/* Cancelling touch pointerdown on the list suppresses WebKit's click. Keep focus on mousedown instead. */}
            {group.items.map(item => <Combobox.Item key={item.key} item={item} className="qk-command-palette__item"
              onPointerDown={event => { if (event.pointerType === "touch") event.stopPropagation(); }}
              onMouseDown={event => event.preventDefault()}>
              {renderLeading && <span className="qk-command-palette__adornment" aria-hidden="true">{renderLeading(item)}</span>}
              <span className="qk-command-palette__copy"><Combobox.ItemText>{item.label}</Combobox.ItemText>
                {item.description && <span className="qk-command-palette__description">{item.description}</span>}
                {item.disabled && item.disabledReason && <span className="qk-command-palette__description">{item.disabledReason}</span>}
              </span>
              {(renderTrailing || !!item.keys?.length) && <span className="qk-command-palette__trailing">
                {renderTrailing ? renderTrailing(item) : <QuireKbd keys={item.keys!} size={density === "compact" ? "xs" : "sm"} />}
              </span>}
            </Combobox.Item>)}
          </Combobox.ItemGroup>)}
        </Combobox.Content>
        {!loading && !errorText && !visible.length && <div className="qk-command-palette__state">
          <QuireEmptyState size="sm" title={labels.empty} description={labels.emptyHint} /></div>}
      </div>
    </Combobox.Root>
    {busy && <p role="status" className="qk-command-palette__status">{labels.busy}</p>}
    {footer && <footer className="qk-command-palette__footer">{footer}</footer>}
  </section>;
});

/** @param props - Modal lifecycle and palette. @returns A dialog preserving the last search across openings. */
export function QuireCommandPaletteDialog({ title, trigger, description, open, defaultOpen = false, onOpenChange, finalFocusEl,
  search, onSearchChange, defaultSearch = "", ...props }: QuireCommandPaletteDialogProps) {
  const [visible, change] = useControllable(open, defaultOpen, onOpenChange);
  const [query, update] = useControllable(search, defaultSearch, onSearchChange);
  const palette = useRef<QuireCommandPaletteHandle>(null);
  return <QuireDialogRoot open={visible} onOpenChange={change} closeOnEscape={false} initialFocusEl={() => palette.current?.getInputElement() ?? null}
    {...(finalFocusEl && { finalFocusEl })} onEscapeKeyDown={event => {
      if (event.isComposing || event.keyCode === 229) event.preventDefault();
      else change(false);
    }}>
    {trigger && <QuireDialogTrigger asChild>{trigger}</QuireDialogTrigger>}
    <QuireDialogContent className="qk-command-palette__dialog" title={title} {...(description !== undefined && { description })} size="medium">
      <QuireCommandPalette {...props} ref={palette} search={query} onSearchChange={update}
        onEscape={event => { props.onEscape?.(event); change(false); }} />
    </QuireDialogContent>
  </QuireDialogRoot>;
}
