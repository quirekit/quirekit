import type { RichContentSurface } from "../rich-content/types";

/** @param widths - Current responsive ratios. @param index - Divider. @returns Offset relative to the complete grid, including fixed gaps. */
export function blockDividerOffset(widths: readonly number[], index: number): string {
  const offset = widths.slice(0,index+1).reduce((sum,value) => sum + value,0);
  return "calc(" + offset + "% + " + ((index+0.5)*24-offset/100*24*(widths.length-1)) + "px)";
}

/**
 * @param surface - Captured column node view.
 * @param editable - Current host permission.
 * @param publish - Transient projected ratios, cleared on commit or cancellation.
 * @returns Keyboard and pointer resize operations for this single column group.
 */
export function createBlockDivider(surface: RichContentSurface, editable: () => boolean, publish: (value: {index:number; widths:number[]} | null) => void) {
  let cleanup: (() => void) | undefined;
  /** @param next - Final ratios. @param doc - Pointer-down source. */
  function apply(next:number[],doc=surface.editor.state.doc):void {
    const position=surface.position(), editor=surface.editor;
    if(editable()&&position!==undefined&&editor.state.doc===doc) {editor.commands.setBlockColumns(position,next);editor.commands.closeHistory();}
  }
  /** @param event - Divider keyboard input. @param index - Adjacent pair. */
  function key(event:KeyboardEvent,index:number):void {
    if(!["ArrowLeft","ArrowRight"].includes(event.key))return;
    event.preventDefault(); const next=[...surface.snapshot().attrs.widths as number[]], delta=event.key==="ArrowRight"?2:-2, total=next[index]!+next[index+1]!;
    next[index]=Math.max(10,total-80,Math.min(80,total-10,next[index]!+delta)); next[index+1]=total-next[index]!; apply(next);
  }
  /** @param event - Pointer session origin. @param index - Divider pair. @param control - Explicit capture owner for delegated event listeners. */
  function drag(event:PointerEvent,index:number,control=event.currentTarget as HTMLElement):void {
    if(event.button!==0||event.isPrimary===false||!editable()||!surface.editor.isEditable)return;
    event.preventDefault();event.stopPropagation();cleanup?.();
    const editor=surface.editor, doc=editor.state.doc, grid=surface.contentDOM!, source=[...surface.snapshot().attrs.widths as number[]];
    const width=grid.getBoundingClientRect().width-24*(source.length-1), start=event.clientX, owner=grid.ownerDocument;
    if(width<=0)return;
    let next=[...source], latest=start, frame:number|undefined;
    publish({index,widths:source});
    control.setPointerCapture(event.pointerId);
    // Measure once at session start. A frame consumes only the latest client
    // coordinate and projects this grid and its at most three separators together.
    /** Projects the latest pointer without changing canonical content or selection. */
    function render():void {
      frame=undefined;
      const total=source[index]!+source[index+1]!;
      next=[...source];next[index]=Math.round(Math.max(10,total-80,Math.min(80,total-10,source[index]!+(latest-start)/width*100))*10)/10;next[index+1]=Math.round((total-next[index]!)*10)/10;
      grid.style.gridTemplateColumns=next.map(value=>`minmax(0,${value}fr)`).join(" ");
      publish({index,widths:next});
    }
    /** @param current - Latest raw pointer sample; unrelated pointers cannot take over. */
    function move(current:PointerEvent):void {
      if(current.pointerId!==event.pointerId)return;
      latest=current.clientX;
      if(frame===undefined)frame=requestAnimationFrame(render);
    }
    /** Releases listeners and restores canonical presentation before optional commit. */
    function stop():void {
      if(frame!==undefined)cancelAnimationFrame(frame);
      owner.removeEventListener("pointermove",move);owner.removeEventListener("pointerup",up);owner.removeEventListener("pointercancel",cancel);owner.removeEventListener("keydown",escape);
      owner.defaultView?.removeEventListener("blur",stop);owner.defaultView?.removeEventListener("resize",stop);editor.off("update",changed);
      if(control.hasPointerCapture(event.pointerId))control.releasePointerCapture(event.pointerId);
      grid.style.gridTemplateColumns=(surface.snapshot().attrs.widths as number[]).map(value=>`minmax(0,${value}fr)`).join(" ");
      publish(null);cleanup=undefined;
    }
    /** @param current - Final pointer endpoint. */
    function up(current:PointerEvent):void {
      if(current.pointerId!==event.pointerId)return;
      if(frame!==undefined)cancelAnimationFrame(frame);
      latest=current.clientX;render();stop();if(next.some((v,i)=>v!==source[i]))apply(next,doc);
    }
    /** Cancels without a document transaction. @param current - Browser cancellation for this pointer. */
    function cancel(current:PointerEvent):void {if(current.pointerId===event.pointerId)stop();}
    /** Invalidates a preview as soon as its source or permission changes. */
    function changed():void {if(editor.state.doc!==doc||!editor.isEditable)stop();}
    /** @param current - Session cancellation key. */
    function escape(current:KeyboardEvent):void {if(current.key==="Escape"){current.preventDefault();stop();}}
    cleanup=stop;owner.addEventListener("pointermove",move);owner.addEventListener("pointerup",up);owner.addEventListener("pointercancel",cancel);owner.addEventListener("keydown",escape);
    owner.defaultView?.addEventListener("blur",stop,{once:true});owner.defaultView?.addEventListener("resize",stop,{once:true});editor.on("update",changed);
  }
  return {drag,key,cancel:() => cleanup?.()};
}
