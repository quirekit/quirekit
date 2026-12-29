import { createPortal } from "react-dom";
import { QuireBlockHandle, QuireToolbarAction, QuireTooltipRoot, QuireTooltipTrigger, QuireTooltipContent, QuireIcon, QuireIconButton, QuireInput, QuireMenuItem, QuireMenuSeparator,
  QuireToolbar, type QuireToolbarProps } from "@quirekit/ui-react";
import { projectBlockDragPreview, type EditorUIBlockDragPreviewState } from "@quirekit/editor-ui/controls";
import type { BlockActionsProps, BlockInsertProps, BlockRailProps } from "./types";

/** @param props - Commands in an active menu context. @returns Structural and clipboard actions. */
export function EditorUIBlockActions(props: BlockActionsProps) {
  const { english, onMove, onCopy, onDelete } = props;
  const mod = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform) ? "⌘" : "Ctrl";
  return <>
    <QuireMenuSeparator />
    <QuireMenuItem value="up" leading={<QuireIcon name="moveUp" />} disabled={!props.canMoveUp} onSelect={() => onMove(-1)}>{english ? "Move up" : "上移"}</QuireMenuItem>
    <QuireMenuItem value="down" leading={<QuireIcon name="moveDown" />} disabled={!props.canMoveDown} onSelect={() => onMove(1)}>{english ? "Move down" : "下移"}</QuireMenuItem>
    <QuireMenuSeparator />
    <QuireMenuItem value="copy" leading={<QuireIcon name="copy" />} disabled={props.canCopy === false} shortcut={[mod,"C"]}
      closeOnSelect={false} onSelect={() => onCopy(false)}>{english ? "Copy" : "复制"}</QuireMenuItem>
    <QuireMenuItem value="cut" leading={<QuireIcon name="scissors" />} disabled={!props.canCut} shortcut={[mod,"X"]}
      closeOnSelect={false} onSelect={() => onCopy(true)}>{english ? "Cut" : "剪切"}</QuireMenuItem>
    <QuireMenuItem value="delete" leading={<QuireIcon name="trash" />} tone="danger" disabled={!props.canDelete} shortcut="⌫"
      onSelect={onDelete}>{english ? "Delete" : "删除"}</QuireMenuItem>
  </>;
}

/** @param props - A command group. @returns Five-column keyboard navigable grid. */
export function EditorUIBlockTypeGrid({label,items,onExecute}: Required<Pick<QuireToolbarProps,"items" | "label" | "onExecute">>) {
  const rows = Array.from({length:Math.ceil(items.length/5)}, (_, index) => ({
    value:"block-types-"+index,label,items:items.slice(index*5,index*5+5)
  }));
  return <div className="qk-editor-block-type-preview" onKeyDown={event => {
    if (!event.defaultPrevented && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
      event.currentTarget.closest<HTMLElement>('[role="menu"]')?.focus({preventScroll:true});
    }
  }}>
    <QuireToolbar className="qk-editor-block-type-toolbar" label={label} rows={rows} onExecute={onExecute}
      align="start" overflow="visible" preserveFocus data-block-types=""/>
  </div>;
}

/** @param props - Query and filtered entries owned by the product. @returns Search with quick actions. */
export function EditorUIBlockInsertSearch({ entries, query, english, empty, onQueryChange, onSelect, children }: BlockInsertProps) {
  return <>
    <div className="qk-block-insert-search" onKeyDown={event => {
      if (event.key === "Escape" || event.nativeEvent.isComposing) return;
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || (event.key === "ArrowLeft" && !query)) {
        event.currentTarget.closest<HTMLElement>('[role="menu"]')?.focus({preventScroll:true});
        return;
      }
      if (event.key === "Enter") {
        const first = entries.find(entry => !entry.disabled);
        if (first) { event.preventDefault(); onSelect(first.value); }
      }
      event.stopPropagation();
    }}>
      <QuireInput type="search" size="sm" width="100%" clearable leading={<QuireIcon name="search"/>}
        aria-label={english ? "Search insert content" : "搜索插入内容"} placeholder={english ? "Search content" : "搜索内容"}
        value={query} onValueChange={onQueryChange}/>
    </div>
    {entries.length > 0 && !query.trim() ? <QuireToolbar className="qk-block-insert-shortcuts"
      label={english ? "Text and lists" : "正文与列表"} align="start" overflow="visible" preserveFocus data-block-insert-types="">
      <div className="qk-block-insert-shortcut-grid qk-layout-field-tight">
        {entries.map(entry => <QuireToolbarAction key={entry.value} label={entry.label} disabled={!!entry.disabled}
          {...entry.icon ? {} : {text:entry.label}} onActivate={() => onSelect(entry.value)}>
          {entry.icon && <QuireIcon name={entry.icon}/>}
        </QuireToolbarAction>)}
      </div>
    </QuireToolbar> : entries.map(entry => <QuireMenuItem key={entry.value} value={entry.value}
      disabled={!!entry.disabled} leading={entry.icon && <QuireIcon name={entry.icon}/>} closeOnSelect={false}
      onSelect={() => onSelect(entry.value)}>{entry.label}</QuireMenuItem>)}
    {children}
    {empty && <p className="qk-block-insert-feedback qk-layout-caption" role="status">{english ? "No matching content" : "没有匹配的内容"}</p>}
  </>;
}

/** @param props - Host geometry and active block. @returns Insertion and drag handles. */
export function EditorUIBlockRail({presentation, placement, menu, english, warning, insertButton = true, onInsert, onPress, onMenu, ...attributes}: BlockRailProps) {
  const {empty, ...mark} = presentation;
  const add = english ? "Insert block" : "插入块";
  return <div {...attributes} className="qk-block-rail" style={placement} data-block-rail="">
    {insertButton && empty && <QuireTooltipRoot disabled={menu !== null} placement="top">
      <QuireTooltipTrigger asChild>
        <QuireIconButton label={add} variant="ghost" size="xs" data-block-add="" onPointerDown={event => {
          event.stopPropagation();
          event.preventDefault();
          if (event.button === 0) event.currentTarget.focus({preventScroll:true});
        }} onClick={onInsert}><QuireIcon name="plus"/></QuireIconButton>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={add}/>
    </QuireTooltipRoot>}
    {warning && <QuireTooltipRoot disabled={menu !== null} placement="top">
      <QuireTooltipTrigger asChild>
        <span className="qk-block-rail__warning" role="img" aria-label={warning} tabIndex={0} data-block-warning="">
          <QuireIcon name="triangleAlert"/>
        </span>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={warning}/>
    </QuireTooltipRoot>}
    <QuireTooltipRoot disabled={menu !== null} placement="top">
      <QuireTooltipTrigger asChild>
        <QuireBlockHandle {...mark} label={english ? "Drag or open block menu" : "拖动或打开块菜单"}
          aria-expanded={menu === "block"} aria-haspopup="menu" data-block-handle=""
          onPointerDown={event => {
            if (event.button === 0 && event.isPrimary !== false) event.currentTarget.focus({preventScroll:true});
            onPress(event);
          }}
          onClick={event => { if (event.detail === 0) onMenu(); }}/>
      </QuireTooltipTrigger>
      <QuireTooltipContent content={english ? "Drag to reorder · Click for menu" : "拖动排序 · 点击打开菜单"}/>
    </QuireTooltipRoot>
  </div>;
}

/** @param props - Client bounds and an optional document layer. @returns Pointer-transparent drop feedback. */
export function EditorUIBlockDragPreview({state,portalTarget,fallback,english}: {
  state: EditorUIBlockDragPreviewState | null; portalTarget?: HTMLElement; fallback?: string; english?: boolean;
}) {
  if (!state) return null;
  const { ghost, line, text, count, refusal } = projectBlockDragPreview(state, fallback, english, portalTarget?.getBoundingClientRect());
  const content = <>
    <div className="qk-block-ghost qk-layout-row" style={ghost} data-block-ghost="" data-block-refused={refusal ? "" : undefined}>
      <QuireIcon name="gripVertical" size={16} />
      <span className="qk-block-ghost__text qk-layout-truncate">{text}</span>
      {count && <span className="qk-block-ghost__count">{count}</span>}
      {refusal && <span className="qk-block-ghost__refusal" role="status">{refusal}</span>}
    </div>
    {line && <div className="qk-block-drop-line" style={line} data-block-drop-line=""/>}
  </>;
  return portalTarget ? createPortal(content,portalTarget) : content;
}
