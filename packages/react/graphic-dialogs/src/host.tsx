import { ownGraphicRequest } from "./request";
import { defaultTheme, QuireLocaleProvider, QuireThemeProvider } from "@quirekit/ui-react";
import type { ReactNode } from "react";
import { FlowchartDialog, MindMapDialog, TextDiagramDialog, WhiteboardDialog } from "./dialogs";
import type { GraphicDialogs, GraphicLauncher } from "./types";

/** @param show - Attach the dialog within the active React provider tree.
 * @param owner - Source document for preview persistence and crash recovery.
 * @param locale - Language at the time of opening.
 * @param extensions - Optional drawing preset for this document only.
 * @returns A single exclusive, cancelable dialog slot for all portable graphic requests.
 */
export function createGraphicDialogs(show:(node:ReactNode)=>void,owner:object,locale:()=>"en"|"zh-CN",
  extensions?: import("@quirekit/whiteboard-editor-react").WhiteboardDialogProps["extensions"]):GraphicDialogs {
  let active:(()=>void)|undefined;
  /** @param render - The lazy dialog specific to this request.
   * @returns A launcher with one release across Escape, host abort, late lazy loading and normal completion.
   */
  function launch<R extends {release():void}>(render:(request:R,close:()=>void,ownerDocument:Document)=>ReactNode):GraphicLauncher<R> {
    return async (request,ownerDocument,signal)=>{
      active?.();
      const draft = ownGraphicRequest(request);
      /** Older dialog callbacks cannot dismiss the next request. */
      function close() {
        if(active!==close)return;
        active=undefined;
        signal.removeEventListener("abort",close);
        show(null);
        draft.release();
      }
      active=close;
      if(signal.aborted) close();
      else {
        signal.addEventListener("abort",close,{once:true});
        // Document-specific accents must not leak into a new diagram's stored preview.
        try {
          show(<QuireLocaleProvider locale={locale()}>
            <QuireThemeProvider theme={defaultTheme} surface={false}>{render(draft,close,ownerDocument)}</QuireThemeProvider>
          </QuireLocaleProvider>);
        }
        catch(error) { close(); throw error; }
      }
      return {close};
    };
  }
  return {
    textDiagram:launch((request,onClose,ownerDocument)=><TextDiagramDialog {...{request,onClose,ownerDocument}} locale={locale()}/>),
    flowchart:launch((request,onClose)=><FlowchartDialog {...{request,onClose}}/>),
    mindMap:launch((request,onClose)=><MindMapDialog {...{request,onClose,owner}}/>),
    whiteboard:launch((request,onClose)=><WhiteboardDialog {...{request,onClose,owner}} {...(extensions && { extensions })}/>)
  };
}
