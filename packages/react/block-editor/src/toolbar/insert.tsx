import { useState } from "react";
import { BLOCK_INSERT_MENU_WIDTH, blockInsertItems, blockTablePickerLabels, groupBlockInsertItems,
  insertAtBlockSlot, insertBlockContent, insertBlockTableAt, isDeferredBlockInsert, restoreBlockEditorFocus } from "@quirekit/block-editor/controls";
import { QuireIcon, QuireInput, QuireMenu, QuireMenuGroup, QuireMenuItem, QuireMenuSubmenu, QuireScrollArea,
  QuireTableSizePicker, QuireToolbarDisclosure, useQuireKitLocale } from "@quirekit/ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockControlProps, BlockInsertListProps } from "./types";

/** @param props - Toolbar state. @returns A searchable picker sharing commands with the block rail. */
export function BlockInsert({editor,scope}: Pick<BlockControlProps,"editor" | "scope">) {
  const {item,expanded,setExpanded,disabled} = scope;
  return <BlockInsertPicker editor={editor} open={expanded} onOpenChange={setExpanded}
    trigger={<QuireToolbarDisclosure toggleOnClick={false} label={item.label} text={item.text ?? item.label} popup="menu"
      expanded={expanded} disabled={disabled} onExpandedChange={setExpanded}><QuireIcon name="insert"/></QuireToolbarDisclosure>}
    onClose={() => {
      setExpanded(false);
      // Release the surrounding More sheet before a deferred authoring task mounts.
      scope.execute();
    }}/>;
}

/** @param props - A toolbar trigger or externally positioned empty-block menu. @returns Search and installed entries. */
export function BlockInsertPicker({open, trigger, onOpenChange, ...list}: BlockInsertListProps & {
  open: boolean; trigger?: React.ReactNode; onOpenChange: (open: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const t = useBlockCopy();
  return <QuireMenu open={open} trigger={trigger} portalled={!!trigger} positioned={!!trigger}
    typeahead={false} closeOnSelect={false} width={BLOCK_INSERT_MENU_WIDTH} maxWidth="calc(100vw - 32px)"
    ariaLabel={t("插入内容块")} onOpenChange={next => {setQuery(""); onOpenChange(next);}}>
    <QuireInput value={query} onValueChange={setQuery} aria-label={t("搜索内容块")} placeholder={t("搜索内容块…")} width="100%" autoFocus/>
    {open && <BlockInsertList {...list} query={query}/>}
  </QuireMenu>;
}

/** @param props - Existing source slot or live selection. @returns The same size grid in all three insertion paths. */
export function BlockInsertList({editor,query="",destination,onClose}: BlockInsertListProps) {
  const [error, setError] = useState("");
  const [table, setTable] = useState(false);
  const t = useBlockCopy();
  const locale = useQuireKitLocale();
  const groups = groupBlockInsertItems(blockInsertItems(editor,query,!!destination,locale));
  /** @param id - Installed catalog identifier. @param accepted - Command result from the captured source. */
  function finish(id: string, accepted: boolean) {
    if (!accepted) { setError(id === "table" ? "当前位置无法插入表格" : "插入位置已变化，请重新打开菜单"); return; }
    onClose();
    if (!isDeferredBlockInsert(id)) restoreBlockEditorFocus(editor);
  }
  return <QuireScrollArea scrollbarVisibility="always" viewportClass="qk-block-insert-viewport">
    {groups.map(group => <QuireMenuGroup key={group.label} label={t(group.label)}>
      {group.items.map(({id,label,icon}) => id === "table" ?
        <QuireMenuSubmenu key={id} open={table} onOpenChange={setTable} width="auto" contentClass="qk-layout-picker-menu"
          leading={<QuireIcon name={icon}/>} trigger={label}>
          {table && <QuireTableSizePicker labels={blockTablePickerLabels(locale)} error={t(error)}
            onSelect={size => finish(id,insertBlockTableAt(editor,size,destination))} onCancel={() => setTable(false)}/>}
        </QuireMenuSubmenu> :
        <QuireMenuItem key={id} value={id} closeOnSelect={false} leading={<QuireIcon name={icon}/>}
          onSelect={() => finish(id,destination ? insertAtBlockSlot(editor,destination,id) : insertBlockContent(editor,id))}>{label}</QuireMenuItem>)}
    </QuireMenuGroup>)}
    {!groups.length && <p role="status" className="qk-type-helper qk-block-insert-message">{t("没有匹配的内容块")}</p>}
    {error && <p role="status" className="qk-type-helper qk-block-insert-message">{t(error)}</p>}
  </QuireScrollArea>;
}
