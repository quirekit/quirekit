import { useLayoutEffect, useState } from "react";
import { useMsfeState } from "@quirekit/msfe-react";
import { createMdDesktopInsertion, mdRecentEmoji, mdToday, restoreMdInput, type MdToolbarContext } from "@quirekit/md-editor/controls";
import { QuireButton, QuireCalendar, QuireEmojiPicker, QuireIcon, QuireMenu, QuireMenuItem, QuireMenuItems,
  QuireMenuSeparator, QuireMenuSubmenu, QuireToolbarDisclosure, type QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";
import { InsertionList } from "../workspace/blocks/menu";
import { PeoplePicker } from "../workspace/blocks/people";

/**
 * @param props - Original intent retained by the host toolbar and current menu state.
 * @returns Product insertions and keyboard-accessible calendar, emoji and people submenus.
 */
export function DesktopInsertion({scope}: {scope:QuireKitToolbarRendererScope}) {
  const {editor,locale,anchor,mentions,insert} = scope.context as MdToolbarContext;
  const {text,overlay} = useMdControls();
  const [session, setSession] = useState<ReturnType<typeof createMdDesktopInsertion>>();
  const [recent,setRecent] = useState<string[]>([]), [error,setError] = useState("");
  useLayoutEffect(() => {
    if (!scope.expanded) { setSession(undefined); return; }
    const active = createMdDesktopInsertion(editor,anchor);
    setSession(active); setError("");
    return active.release;
  }, [scope.expanded, editor, anchor]);
  // Menus need a current target when a remote edit moves or removes the original block.
  // The closed disclosure does not observe source transactions or create a second anchor.
  const state = useMsfeState(scope.expanded ? editor : undefined);
  const model = state && session?.project(locale);
  /** Restore the input only after the completed insertion closes its menu. */
  function done(): void {
    scope.setExpanded(false);
    restoreMdInput(editor);
  }
  /** @param side - Source block boundary. @param value - Snippet or parameterized task. */
  function beside(side:"before"|"after",value:string): void {
    const result = session?.beside(side,value,locale);
    if (!result) setError(text.conflict);
    else if (result === true) done();
    else { insert(result); scope.setExpanded(false); }
  }
  /** @param kind - Active inline picker. @param value - Selected ISO date or emoji. */
  function commit(kind:"date"|"emoji",value:string):void {
    if (!session?.commit(kind,value)) { setError(text.conflict); return; }
    if (kind === "emoji") setRecent(current => mdRecentEmoji(current,value));
    done();
  }
  /** @param action - Toolbar intent carrying its original target. */
  function select(action:string): void { scope.execute(action); scope.setExpanded(false); }
  return <QuireMenu width="264px" open={scope.expanded} ariaLabel={scope.item.label} closeOnSelect={false}
    portalTarget={overlay?.current ?? editor.element.ownerDocument.body} onOpenChange={scope.setExpanded}
    trigger={<QuireToolbarDisclosure label={scope.item.label} text={scope.item.label} popup="menu" indicator toggleOnClick={false}
      expanded={scope.expanded} disabled={scope.disabled} onExpandedChange={scope.setExpanded}><QuireIcon name="insert"/></QuireToolbarDisclosure>}>
    {model && <>
      {model.hint && <p role="status" className="m-0 p-qk-inline qk-type-helper text-qk-text-secondary">{model.hint}</p>}
      {(model.targets.before || model.targets.after) && <>
        {(["before","after"] as const).map(side => <QuireMenuSubmenu key={side} width="224px" trigger={model.labels[side]}
          leading={<QuireIcon name={side === "before" ? "moveUp" : "moveDown"}/>}>
          {model.targets[side] && <InsertionList target={model.targets[side]} mentions={!!mentions} select={value => beside(side,value)}/>}
        </QuireMenuSubmenu>)}
        <QuireMenuSeparator/>
      </>}
      <QuireMenuItems items={model.common} onSelect={select}/>
      <QuireMenuSubmenu width="auto" contentProps={{"aria-label":text.date}} trigger={text.date} leading={<QuireIcon name="calendarDays"/>}>
        <div onKeyDown={event => event.stopPropagation()}>
          <QuireCalendar label={text.date} density="compact" onValueChange={value => { if (typeof value === "string") commit("date",value); }}
            footer={<QuireButton variant="ghost" size="sm" onClick={() => commit("date",mdToday())}>{text.today}</QuireButton>}/>
        </div>
      </QuireMenuSubmenu>
      <QuireMenuSubmenu width="auto" contentProps={{"aria-label":text.emoji}} trigger={text.emoji} leading={<QuireIcon name="smile"/>}>
        <QuireEmojiPicker recent={recent} autofocus onSelect={item => commit("emoji",item.value)}/>
      </QuireMenuSubmenu>
      {mentions ? <QuireMenuSubmenu width="auto" contentProps={{"aria-label":text.mention}} trigger={text.mention} leading={<QuireIcon name="atSign"/>}>
        {anchor && <PeoplePicker anchor={anchor} source={mentions} complete={done}/>}
      </QuireMenuSubmenu> : <QuireMenuItem value="mention" disabled title={text.mentionUnavailable} leading={<QuireIcon name="atSign"/>}>{text.mention}</QuireMenuItem>}
      <QuireMenuItems items={model.rest} onSelect={select}/>
      {error && <p role="alert" className="px-qk-surface text-qk-helper">{error}</p>}
    </>}
  </QuireMenu>;
}
