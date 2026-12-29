import { useLayoutEffect, useState } from "react";
import { bindBlockTableMenu, blockTableMenuAnchor, blockTableViewport, blockTableRails, blockTableCornerItems, executeBlockTableTool, insertTableBoundary, moveTableAxis, resizeTableAxis,
  selectTableBar, tableMoveSource, tableToolbarItems, type BlockTableMenuState } from "@quirekit/block-table";
import { localizeBlockEntries, translateBlockText } from "@quirekit/block-editor/controls";
import { bindEditorToolbar, EditorUIAnchoredOverlay, EditorUITableChrome } from "@quirekit/editor-ui-react";
import { QuireMenu, QuireToolbar, useQuireKitLocale, useQuireNarrowLayout } from "@quirekit/ui-react";
import { TableFill, TableStyles } from "./gallery";
import type { BlockTableMenuProps } from "./types";

const renderers = { fill:TableFill, styles:TableStyles };

/** @param props - Host editor and optional viewport. @returns Cell operations and rails over the retained HTML table. */
export function BlockTableMenu({editor,viewport,editable,visible,locale,toolbarPlugins}: BlockTableMenuProps) {
  const inherited = useQuireKitLocale(), language = locale ?? inherited;
  const host = viewport ?? blockTableViewport(editor);
  const narrow = useQuireNarrowLayout(host ?? null,560);
  const [projection,setProjection] = useState<BlockTableMenuState>();
  useLayoutEffect(() => {
    setProjection(undefined);
    if (!host || editable === false) return;
    return bindBlockTableMenu(editor,host,setProjection);
  },[editor,host,editable]);
  const target = projection?.target;
  if (!host || !target || editable === false || !editor.isEditable || visible?.(target.map,target.doc) === false) return null;
  const {model,scrollModel,selectionOwned,identity,message,heading} = projection;
  const fragment = scrollModel?.fragments[0], hitFragment = model?.fragments[0];
  if (!model || !fragment || !hitFragment) return null;
  const rails = blockTableRails(editor,target,fragment,selectionOwned);
  const tools = selectionOwned && bindEditorToolbar(localizeBlockEntries(language,tableToolbarItems(editor,target)),toolbarPlugins,"table",false);
  const label = translateBlockText(language,"表格操作");
  const cornerLabel = translateBlockText(language,"选择整表");
  const anchor = blockTableMenuAnchor(projection,narrow);
  const documentHost = host.querySelector<HTMLElement>("[data-block-document-overlays]") ?? host;
  return <>
    <EditorUITableChrome fragment={fragment} hitFragment={hitFragment} sizing={model.sizing} teleportTarget={host}
      interactionRoot={host} ownerDocument={host.ownerDocument} themeRoot={host} identity={identity}
      locale={language.startsWith("en") ? "en" : "zh-CN"} selectionOwned={selectionOwned}
      rowIndex={target.rect.startRow} columnIndex={target.rect.startColumn} rowBackground={rails.background("row")}
      columnBackground={rails.background("column")} selected={rails.selected} current={rails.current}
      moveSource={axis => tableMoveSource(editor,target,axis)}
      renderCorner={({selected,activate}) => <QuireMenu ariaLabel={cornerLabel} portalTarget={host}
        items={localizeBlockEntries(language,blockTableCornerItems(editor,target))}
        onSelect={value => { executeBlockTableTool(editor,target,String(value),model); editor.commands.focus(); }}
        trigger={<button type="button" className="qk-editor-table__corner" data-table-bar="table" aria-label={cornerLabel}
          aria-pressed={selected} onPointerDown={event => { event.preventDefault(); event.stopPropagation(); }}
          onClickCapture={activate}/>}/>}
      onSelect={(mode,index,extend) => selectTableBar(editor,target,mode,index,extend)}
      onInsert={request => insertTableBoundary(editor,target,request)}
      onResize={request => resizeTableAxis(editor,target,model,request)}
      onMove={request => moveTableAxis(editor,target,request)}/>
    {tools && <EditorUIAnchoredOverlay show label={label} layer="chrome" placement={narrow ? "top-start" : projection.placement}
      viewport={host} documentHost={documentHost} anchor={anchor} onOpenChange={open => { if (!open) editor.commands.focus(); }}>
        <div data-block-table-tools="">
          <QuireToolbar key={projection.generation} preserveFocus label={label} variant="elevated" overflow="collapse"
            mode={narrow ? "mobile" : "desktop"} popupPresentation={narrow ? "bottom" : "anchored"} items={tools.items}
            renderers={renderers} context={{editor,target,heading,locale:language}}
            onExecute={event => tools.execute(editor,event.value,projection.execute)}/>
          {message && <span role="status" className="qk-type-helper">{translateBlockText(language,message)}</span>}
        </div>
    </EditorUIAnchoredOverlay>}
  </>;
}
