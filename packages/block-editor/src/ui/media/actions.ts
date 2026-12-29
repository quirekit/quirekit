import type { Editor } from "@quirekit/core";
import { mediaTargetCurrent, updateBlockMedia } from "../../media/commands";
import { defaultMediaPresentation, readMediaPresentation } from "../../media/presentation";
import { chooseBlockImage } from "../../media/files";
import { openBlockMediaPreview } from "../../media/preview";
import { insertBlockObject } from "../insert/objects";
import { blockMediaToolbarItems } from "./catalog";
import type { BlockMediaContext, BlockMediaTask } from "./types";

/** @param editor - Mounted surface. @param context - Measured source. @returns Only a resolved original preview can be cropped. */
function mediaSource(editor: Editor, context: BlockMediaContext) {
  const root = editor.view.nodeDOM?.(context.target.pos) as HTMLElement | null;
  const image = root?.querySelector("img");
  return image?.getAttribute("src")?.trim() ? image.src : "";
}

/** @param editor - Session and permissions. @param context - Current source. @returns Controls for both object toolbars. */
export function blockMediaTools(editor: Editor, context: BlockMediaContext) {
  const {node} = context.target;
  const items = blockMediaToolbarItems(node.type.name === "image", !!readMediaPresentation(node.attrs.media).href, !!mediaSource(editor,context));
  return editor.isEditable ? items : items.filter(item => item.value === "preview");
}

/**
 * @param editor - Canonical document owner.
 * @param context - Immutable object selection and current visible dimensions.
 * @param value - Toolbar or context-menu action.
 * @returns A delayed form task, or null after an immediate command.
 */
export function executeBlockMedia(editor: Editor, context: BlockMediaContext | null, value: string): BlockMediaTask | null {
  if (!context || context.target.doc !== editor.state.doc) return null;
  const {target, frame:{rect}, maximumWidth} = context;
  if (value === "preview") { openBlockMediaPreview(editor,target.pos); return null; }
  if (!mediaTargetCurrent(editor,target)) return null;
  const media = readMediaPresentation(target.node.attrs.media);
  if (value === "edit") insertBlockObject(editor,target.node.type.name,undefined,target.pos);
  else if (["size","crop","caption","link","metadata"].includes(value)) {
    const src = mediaSource(editor,context);
    return value === "crop" && !src ? null : {...context,src,task:value};
  } else if (value === "replace") chooseBlockImage(editor,target);
  else if (value === "delete") editor.chain().closeHistory().deleteRange({from:target.pos,to:target.pos+target.node.nodeSize}).run();
  else if (value.startsWith("align:")) updateBlockMedia(editor,target,{align:value.slice(6) as "left" | "center" | "right"});
  else if (value.startsWith("rotate:")) {
    const scale = Math.min(1,maximumWidth/rect.height);
    updateBlockMedia(editor,target,{ rotation:media.rotation+(value === "rotate:right" ? 90 : -90), width:rect.height*scale, height:rect.width*scale });
  } else if (value === "open-link" && media.href) editor.view.dom.ownerDocument.defaultView?.open(media.href,"_blank","noopener,noreferrer");
  else if (value === "flip:x") updateBlockMedia(editor,target,{flipX:!media.flipX});
  else if (value === "flip:y") updateBlockMedia(editor,target,{flipY:!media.flipY});
  else if (value === "reset-crop") updateBlockMedia(editor,target,{crop:defaultMediaPresentation.crop,width:null,height:null});
  else if (value === "reset-transform") updateBlockMedia(editor,target,{rotation:0,flipX:false,flipY:false,width:null,height:null});
  else if (value === "reset-size") updateBlockMedia(editor,target,{width:null,height:null});
  return null;
}
