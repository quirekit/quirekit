import { useEffect, useRef, useState } from "react";
import { fileDirectory } from "@quirekit/editor-ui/controls";
import { joinHostFileItems, selectHostFileItem } from "@quirekit/editor-ui/workspace";
import { QuireIcon, QuireIconButton, QuireMenu, QuireThemeProvider, type QuireMenuProps } from "@quirekit/ui-react";
import type { EditorFileMenuProps } from "./types";

/** @param props - Commands, localized trigger and visibility. @returns One menu level at a time on touch devices. */
export function EditorUIFileMenu({ label, items: own, embedding, onSelect, backLabel, open, onOpenChange, width, iconSize = 16, triggerProps }: EditorFileMenuProps) {
  const [visible, setVisible] = useState(false);
  const [compact, setCompact] = useState(false);
  const [path, setPath] = useState<string[]>([]);
  const focus = useRef<string | null>(null);
  const active = open ?? visible;
  const items = joinHostFileItems(own, embedding);
  const directory = compact && active ? fileDirectory(items, path, backLabel ?? label) : undefined;
  const depth = directory?.depth ?? 0;
  useEffect(() => {
    if (depth < path.length) setPath(path.slice(0, depth));
    if (!active) focus.current = null;
  }, [path, active, depth]);

  /** @param key - Activated item in the current permission projection. */
  function select(key: string) {
    if (directory?.depth && key === directory.back) setPath(path.slice(0, -1));
    else if (directory?.branches.has(key)) setPath([...path, key]);
    else if (!selectHostFileItem(key, embedding)) onSelect(key);
    focus.current = null;
  }

  /** @param node - Trigger in the host document. @param touch - Whether the current activation was a touch. */
  function prepare(node: HTMLElement, touch = false) {
    if (active) return;
    const size = node.closest("header")?.clientWidth || node.ownerDocument.documentElement.clientWidth;
    setCompact(touch || (size > 0 && size < 640));
  }
  const trigger = <QuireIconButton {...triggerProps} label={label} size="sm" variant="ghost" className="qk-editor-file-trigger shrink-0"
    onPointerDownCapture={e => prepare(e.currentTarget, e.pointerType === "touch")}
    onKeyDownCapture={e => prepare(e.currentTarget)}><QuireIcon name="menu" size={iconSize} /></QuireIconButton>;
  const navigate: QuireMenuProps["onKeyDownCapture"] = event => {
    if (!directory) return;
    const key = focus.current;
    if (event.key === "ArrowRight" && key && directory.branches.has(key)) select(key);
    else if (depth && (event.key === "ArrowLeft" || event.key === "Escape")) select(directory.back);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };
  return <QuireThemeProvider surface={false} overrides={compact ? {components:{ Menu:{ itemHeight:"44px" } }} : {}}>
    <QuireMenu ariaLabel={label} trigger={trigger} open={active} width={width ?? "auto"} onKeyDownCapture={navigate}
      {...!width && { minWidth: compact ? 272 : 224 }} maxWidth={compact ? 336 : 304}
      items={directory?.rows ?? items} onHighlightChange={key => { focus.current = key; }} onSelect={select}
      onOpenChange={next => { setVisible(next); onOpenChange?.(next); }} />
  </QuireThemeProvider>;
}
