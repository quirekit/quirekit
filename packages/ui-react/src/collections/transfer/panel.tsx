import { transferFilter, transferToggleAll } from "@quirekit/ui/shared";
import { useEffect, useId, useMemo, useState } from "react";
import { QuireCheckbox } from "../../fields/choice/checkbox";
import { ChoiceFieldItem } from "../../fields/choice/group";
import { QuireInput } from "../../fields/text/input";
import { QuireListbox } from "../../navigation/listbox/listbox";
import { useQuireKitMessages } from "../../providers/context";
import type { PanelProps } from "./types";

/** @param props - List and temporary selection. @returns A searchable list with select-all and hidden member guidance. */
export function Panel({ label, items, selected, select, side, disabled, searchable, unavailable, density = "regular", renderItem }: PanelProps) {
  const id = useId();
  const text = useQuireKitMessages("transfer");
  const [query, search] = useState("");
  const visible = useMemo(() => transferFilter(items, searchable ? query : ""), [items, searchable, query]);
  const enabled = visible.filter(item => !item.disabled);
  const checked = enabled.length && enabled.every(item => selected.includes(item.value)) ? true : selected.length ? "indeterminate" : false;
  useEffect(() => {
    const available = new Set(items.filter(item => !item.disabled).map(item => item.value));
    const next = selected.filter(key => available.has(key));
    if (next.length !== selected.length) select(next);
  }, [items, select, selected]);
  return <section className="qk-transfer__panel" data-transfer-side={side} aria-label={label}>
    <div className="qk-transfer__header">
      <ChoiceFieldItem value={id + "-all"}>
        <QuireCheckbox label={text.selectAllSide(label)} checked={checked} disabled={disabled || !enabled.length}
          required={false} readOnly={false} onCheckedChange={() => select(transferToggleAll(visible, selected))}>
          <span className="sr-only">{text.selectAll}</span>{label}
        </QuireCheckbox>
      </ChoiceFieldItem>
      <span className="qk-transfer__count">{selected.length} / {visible.length}</span>
    </div>
    {searchable && <div className="qk-transfer__search">
      <QuireInput id={id + "-search"} value={query} width="100%" disabled={disabled} required={false} readOnly={false}
        invalid={false} aria-label={text.search(label)} placeholder={text.searchPlaceholder}
        onValueChange={next => { search(next); select([]); }} />
    </div>}
    <QuireListbox value={selected} onValueChange={select} items={visible} label={label} hideLabel selectionMode="multiple"
      density={density} disabled={disabled} className="qk-transfer__list" contentClass="qk-transfer__content"
      {...(renderItem && { renderItem: state => renderItem({ ...state, side }) })}
      empty={searchable && query.trim() ? text.noResults : text.empty} />
    {!!unavailable && <p className="qk-transfer__notice">{text.unavailable(unavailable)}</p>}
  </section>;
}
