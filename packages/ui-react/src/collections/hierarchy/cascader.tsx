import {
  cascaderLevels, cascaderList, revealCascaderOption, searchHierarchy, showLastCascaderLevel, type QuireKitTreeNode
} from "@quirekit/ui/shared";
import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { QuireListbox } from "../../navigation/listbox/listbox";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { useAdaptivePresentation } from "../../shared/presentation";
import { PickerField } from "./field";
import { useHierarchy } from "./state";
import type { QuireCascaderProps } from "./types";

/** One sibling list and the requests it forwards to the browsing path. */
interface LevelProps {
  /** Field accessible name. */
  label: string;
  /** Zero-based depth. */
  level: number;
  /** Siblings displayed by this level. */
  nodes: readonly QuireKitTreeNode[];
  /** Current branch or leaf being browsed. */
  active: string | undefined;
  /** Committed terminal id. */
  selected: string | undefined;
  /** Pointer movement over an enabled option, or undefined elsewhere. */
  onHover: (id: string | undefined) => void;
  /** Pointer crossing into or out of this level. */
  onCross: () => void;
  /** Click or keyboard activation. */
  onSelect: (id: string) => void;
  /** Cross-level keyboard navigation. */
  onNavigate: (event: KeyboardEvent) => void;
}

/** @param props - Level data and requests. @returns One independently scrollable column. */
function Level({ label, level, nodes, active, selected, onHover, onCross, onSelect, onNavigate }: LevelProps) {
  const text = useQuireKitMessages("cascader");
  const column = useRef<HTMLDivElement>(null);
  const shown = useRef(active);
  shown.current = active;
  useLayoutEffect(() => revealCascaderOption(column.current, shown.current), [selected]);
  const branch = nodes.find(node => node.id === active && node.children?.length);

  /** @param event - Pointer movement inside this level's options. */
  function hover(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    const option = (event.target as HTMLElement).closest<HTMLElement>('[role="option"]');
    onHover(option?.getAttribute("aria-disabled") === "true" ? undefined : option?.dataset.value);
  }

  return <div ref={column} className="qk-cascader__level" data-cascader-level={level}
    onPointerEnter={onCross} onPointerLeave={onCross} onPointerMove={hover} onKeyDownCapture={onNavigate}>
    <QuireListbox label={text.level(label, level + 1)} hideLabel value={branch ? [branch.id] : []}
      items={nodes.map(node => ({ value: node.id, label: node.label, disabled: !!node.disabled }))} onSelect={onSelect}
      renderItem={({ item }) => <>
        <span className="qk-cascader__label" title={item.label}>{item.label}</span>
        {nodes.some(node => node.id === item.value && (node.children?.length || node.childrenCount))
          ? <QuireIcon name="chevronRight" size={12} className="qk-hierarchy-picker__next" />
          : selected === item.value && <QuireIcon name="check" size={16} className="qk-cascader__check" />}
      </>} />
  </div>;
}

/** Browsing surface shared by the column and one-level views. */
interface PanelsProps {
  /** Prepared hierarchy with inherited lock state. */
  nodes: readonly QuireKitTreeNode[];
  /** Field accessible name. */
  label: string;
  /** Committed path, restored when the panel opens. */
  value: readonly string[];
  /** Whether pointer hover previews branches. */
  hover: boolean;
  /** Show only the deepest level with a return action. */
  single: boolean;
  /** Commits a terminal node. */
  choose: (key: string) => void;
  /** Search results that temporarily replace the levels. */
  children?: ReactNode;
}

/** @param props - Live path and eligible nodes. @returns Adjacent levels with delayed hover and RTL-aware keyboard navigation. */
function Panels({ nodes, label, value, hover, single, choose, children }: PanelsProps) {
  const text = useQuireKitMessages("cascader");
  const root = useRef<HTMLDivElement>(null);
  const [path, setPath] = useState(value);
  /** Branch just left in the one-level view, still marked after returning. */
  const [left, setLeft] = useState<string>();
  const pending = useRef<{ key: string; timer: ReturnType<typeof setTimeout> } | undefined>(undefined);
  const destination = useRef<number | undefined>(undefined);
  const levels = useMemo(() => cascaderLevels(nodes, path), [nodes, path]);

  /** Invalidate any hover that would outlive its list or a subsequent keyboard action. */
  function cancelHover() {
    clearTimeout(pending.current?.timer);
    pending.current = undefined;
  }
  const searching = !!children;
  useLayoutEffect(() => cancelHover, [nodes, searching]);
  useLayoutEffect(() => showLastCascaderLevel(root.current), [levels.length, searching]);
  useLayoutEffect(() => {
    if (destination.current !== undefined) cascaderList(root.current, destination.current)?.focus({ preventScroll: true });
    destination.current = undefined;
  }, [path]);

  /** @param level - Parent list. @param id - New parent id, or a leaf that collapses an adjacent branch. */
  function preview(level: number, id: string) {
    if (!levels[level]?.some(node => node.id === id && !node.disabled)) return;
    setLeft(undefined);
    setPath(previous => [...previous.slice(0, level), id]);
  }

  /** @param level - Current depth whose branch closes. */
  function back(level: number) {
    if (level < 1) return;
    cancelHover();
    destination.current = level - 1;
    if (single) setLeft(path[level - 1]);
    setPath(path.slice(0, level - 1));
  }

  /** @param event - Left/right arrow from a listbox. @param level - List receiving the key. */
  function navigate(event: KeyboardEvent, level: number) {
    const list = event.target as HTMLElement;
    if (list.getAttribute("role") !== "listbox") return;
    const rtl = getComputedStyle(list).direction === "rtl";
    const forward = event.key === (rtl ? "ArrowLeft" : "ArrowRight");
    const backward = event.key === (rtl ? "ArrowRight" : "ArrowLeft");
    if (!forward && !backward) return;
    event.preventDefault();
    event.stopPropagation();
    cancelHover();
    if (backward) {
      back(level);
      return;
    }
    const current = list.ownerDocument.getElementById(list.getAttribute("aria-activedescendant") ?? "");
    const branch = levels[level]?.find(node => node.id === current?.dataset.value && !node.disabled);
    if (!branch?.children?.length) return;
    destination.current = level + 1;
    preview(level, branch.id);
  }

  /** @param level - Hovered level. @param id - Enabled option below the pointer. */
  function hoverOption(level: number, id: string | undefined) {
    if (!hover || single) return;
    if (!id || path[level] === id) {
      cancelHover();
      return;
    }
    const key = level + ":" + id;
    if (pending.current?.key === key) return;
    cancelHover();
    pending.current = { key, timer: setTimeout(() => { preview(level, id); cancelHover(); }, 140) };
  }

  /** @param level - Activated level. @param id - Click or keyboard candidate. */
  function select(level: number, id: string) {
    cancelHover();
    // The activated list leaves the one-level view, so focus follows into its replacement.
    if (single && levels[level]?.some(node => node.id === id && node.children?.length)) destination.current = level + 1;
    preview(level, id);
    choose(id);
  }

  // A search temporarily replaces the lists without discarding an uncommitted browsing path.
  if (searching) return <div className="qk-cascader__results" style={{ "--qk-cascader-levels": levels.length } as CSSProperties}>{children}</div>;
  const last = levels.length - 1;
  const branch = single && last > 0 ? levels[last - 1]!.find(node => node.id === path[last - 1]) : undefined;
  return <>
    {branch && <button type="button" className="qk-cascader__back" aria-label={text.back(branch.label)} onClick={() => back(last)}>
      <QuireIcon name="chevronLeft" size={16} className="qk-cascader__back-icon" /><span className="qk-cascader__label">{branch.label}</span>
    </button>}
    <div ref={root} className="qk-cascader__columns">
      {levels.map((siblings, level) => (!single || level === last) &&
        <Level key={level + ":" + (level ? path[level - 1] : "")} label={label} level={level} nodes={siblings} active={path[level] ?? left}
          selected={value.at(-1)} onHover={id => hoverOption(level, id)} onCross={cancelHover}
          onSelect={id => select(level, id)} onNavigate={event => navigate(event, level)} />)}
    </div>
  </>;
}

/** @param props - Hierarchical choices and search policy. @returns A complete path selector. */
export function QuireCascader(props: QuireCascaderProps) {
  const state = useHierarchy(props);
  const { query, entries, value, open, nodes, setOpen, commit } = state;
  const text = useQuireKitMessages("hierarchyPicker");
  const field = useRef<HTMLDivElement>(null);
  // Phones have no room for adjacent columns and show one level at a time.
  const single = useAdaptivePresentation(field, "auto", false).resolved === "bottom";

  /** @param id - Terminal identifier in the live hierarchy. */
  function choose(id: string) {
    const entry = entries.find(item => item.node.id === id);
    if (!entry?.leaf || entry.node.disabled) return;
    commit(entry.path.map(node => node.id));
    setOpen(false);
  }

  return <PickerField state={state} root={field} separator=" / " columns={!single}>
    {open && <Panels key={JSON.stringify(value)} nodes={nodes} value={value} label={props.label} single={single}
      hover={props.expandTrigger !== "click"} choose={choose}>
      {query.trim() && <QuireListbox label={text.searchResults(props.label)} hideLabel empty={text.noMatches} value={value.slice(-1)}
        items={searchHierarchy(entries.filter(entry => entry.leaf), query).map(entry => ({
          value: entry.node.id, label: entry.text, disabled: !!entry.node.disabled
        }))} onSelect={choose} />}
    </Panels>}
  </PickerField>;
}
