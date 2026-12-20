import { filterActionDirectory, groupActionMenu } from "@quirekit/ui/shared";
import { useId } from "react";
import { QuireInput } from "../fields/text/input";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import type { QuireActionDirectoryProps } from "./types";

/** @param props - One action directory level. @returns Filterable buttons in adjacent groups. */
export function QuireActionDirectory({ actions, layout, searchable, searchPlaceholder, query, filter, busy, onActivate,
  renderIcon, onQueryChange }: QuireActionDirectoryProps) {
  const id = useId();
  const text = useQuireKitMessages("actionMenu");
  const [value, update] = useControllable(query, "", onQueryChange);
  const groups = groupActionMenu(filterActionDirectory(actions, searchable ? value : "", filter));
  return <div className="qk-action-directory" aria-busy={busy || undefined}>
    {searchable && <div className="qk-action-directory__search">
      <label className="qk-action-directory__search-label" htmlFor={id}>{text.search}</label>
      <QuireInput id={id} type="search" size="md" width="100%" autoComplete="off" placeholder={searchPlaceholder ?? text.searchPlaceholder}
        value={value} readOnly={busy} onValueChange={update} leading={<QuireIcon name="search" />} />
    </div>}
    {groups.map((group, i) => <section key={i} className="qk-action-sheet__group" aria-labelledby={group.label ? id + i : undefined}>
      {group.label && <h3 id={id + i} className="qk-action-sheet__group-label">{group.label}</h3>}
      <div className={cx("qk-action-directory__actions", layout === "grid" && "qk-action-directory__actions--grid")}>
        {group.actions.map(action => <button type="button" key={action.value} className="qk-action-sheet__action"
          data-action-value={action.value} data-danger={action.danger || undefined} disabled={action.disabled}
          aria-disabled={busy || undefined} onClick={() => { if (!busy && !action.disabled) onActivate?.(action.value); }}>
          {(renderIcon || action.icon) && <span className="qk-action-sheet__icon" aria-hidden="true">
            {renderIcon?.(action) ?? (action.icon && <QuireIcon name={action.icon} size={20} />)}
          </span>}
          <span className="qk-action-sheet__copy"><span className="qk-action-sheet__label">{action.label}</span>
            {action.description && <span className="qk-action-sheet__description">{action.description}</span>}</span>
          {action.kind === "branch" && <svg className="qk-menu__disclosure" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>}
        </button>)}
      </div>
    </section>)}
    {!groups.length && <p className="qk-action-sheet__empty" role="status">{text.empty}</p>}
  </div>;
}
