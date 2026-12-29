import { useLayoutEffect, useMemo, useReducer, useState } from "react";
import { createPortal } from "react-dom";
import { classicBlockMark, classicBlockPosition, createClassicBlockRail, createGenericBlockTypes,
  type ClassicBlockTools } from "@quirekit/classic-editor/shared";
import { EditorUIBlockActions, EditorUIBlockDragPreview, EditorUIBlockRail, EditorUIBlockTypeGrid } from "@quirekit/editor-ui-react";
import { QuireIcon, QuireMenu, QuireMenuSeparator, QuireMenuSubmenu } from "@quirekit/ui-react";
import type { ClassicRibbonModel, ClassicRibbonProps } from "../types";
import { BlockInsert } from "./insert";
import type { ClassicBlockChoice } from "./types";

/** @param props - Current workspace and document commands.
 * @returns A native handle, drag feedback and menu on the active page layer. */
export function ClassicBlocks({editor,en,root,tools,model}: Pick<ClassicRibbonProps,"editor"|"en"> & {
  root:HTMLElement; tools:ClassicBlockTools | undefined; model:ClassicRibbonModel;
}) {
  const [,refresh] = useReducer((tick:number) => tick+1,0);
  const [error,setError] = useState(false);
  const rail = useMemo(() => createClassicBlockRail(<T,>(initial:T) => {
    let value = initial;
    return {
      get value() { return value; },
      set value(next:T) {
        if (Object.is(value,next)) return;
        value = next;
        refresh();
      }
    };
  }),[]);
  const shell = root.closest<HTMLElement>(".qk-classic-editor");
  useLayoutEffect(() => {
    if (shell && typeof editor.commands.selectBlockRange === "function") return rail.mount(editor,shell);
  },[rail,editor,shell]);
  const current = rail.hover.value, menu = rail.menu.value, preview = rail.preview.value;
  useLayoutEffect(() => { setError(false); },[menu]);
  const node = current?.block.node;
  const mark = useMemo(() => node && classicBlockMark(node,tools?.resolve(node,{editor})),[node,editor,tools]);
  const host = editor.mountedView?.dom.closest<HTMLElement>(".qk-classic-editor__document-scroll-content");
  if (preview) return <EditorUIBlockDragPreview state={preview} fallback={en ? "Selected block" : "所选块"} english={en}/>;
  if (!current || !mark || !host) return null;
  const {style,anchor} = classicBlockPosition(editor,current,host,mark.empty);
  const close = () => { rail.menu.value = null; };
  const execute = (choice?:ClassicBlockChoice) => {
    if (!choice || choice.disabled || !choice.run()) return;
    close();
    editor.view.focus();
  };
  const locale = en ? "en" : "zh-CN";
  const presets = menu ? tools?.types ?? createGenericBlockTypes(editor) : [];
  const feature = menu && model.blockMenu?.(close);
  const types: ClassicBlockChoice[] = menu === "block" ? [
    ...presets.map(({id,label,icon,action}) => ({
      value:id, label:label[locale], icon, pressed:action.isActive({editor}), disabled:!action.canExecute({editor}),
      run:() => action.run({editor})
    })), ...feature?.types ?? []
  ] : [];
  const canDelete = menu === "block" && editor.can().deleteSelection();
  const insert = (side?: "before" | "after") => <BlockInsert {...{rail,side,editor,presets,locale,feature,execute}}/>;
  return <>
    {createPortal(<EditorUIBlockRail presentation={mark} placement={style} menu={menu} english={en}
      onMenu={rail.open} onPress={event => rail.press(event.nativeEvent)} onInsert={() => rail.openInsert("before")}/>,host)}
    {menu && <QuireMenu open anchorPoint={anchor} placement="left-start" initialFocus={menu==="block"?"menu":"auto"}
      closeOnSelect={false} width={menu==="insert"?"240px":"200px"} lang={locale} data-block-menu=""
      ariaLabel={menu==="insert"?(en?"Insert content":"插入内容"):(en?"Block actions":"块操作")}
      onOpenChange={open => { if (!open) close(); }}>
      {menu==="insert" ? insert() : <>
        <EditorUIBlockTypeGrid items={types.map(({run,...item}) => ({...item,kind:"toggle",tooltip:item.label}))}
          label={en?"Block type":"块类型"} onExecute={event => execute(types.find(item=>item.value===event.value))}/>
        <QuireMenuSeparator/>
        {feature?.formatting}
        {(["before","after"] as const).map(side => <QuireMenuSubmenu key={side} width="240px"
          contentProps={{lang:locale,...{"data-block-insert":side}}}
          trigger={side==="before"?(en?"Insert above":"上方插入"):(en?"Insert below":"下方插入")}
          leading={<QuireIcon name={side==="before"?"arrowUp":"arrowDown"}/>}>{insert(side)}</QuireMenuSubmenu>)}
        <EditorUIBlockActions english={en} canMoveUp={rail.move(-1,true)} canMoveDown={rail.move(1,true)}
          canCut={canDelete} canDelete={canDelete} onMove={direction => rail.move(direction)}
          onCopy={cut => setError(!rail.copy(cut))} onDelete={() => {
            if (editor.commands.deleteSelection()) { close(); editor.view.focus(); }
          }}/>
        {feature?.review}
        {error && <p role="status">{en?"Copy failed. Try the system copy shortcut.":"复制未完成，请使用系统复制快捷键重试。"}</p>}
      </>}
    </QuireMenu>}
  </>;
}
