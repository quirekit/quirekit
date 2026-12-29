import type { Editor } from "@quirekit/core";
import type { QuireKitImageCropResult } from "@quirekit/ui/shared";
import { updateBlockMedia } from "../../media/commands";
import { readMediaPresentation } from "../../media/presentation";
import type { BlockMediaPresentation } from "../../media/types";
import type { BlockMediaTask } from "./types";

/** @param task - Exact source and measured dimensions. @returns Localized title key, not a copy of the document. */
export function blockMediaTitle(task: string) {
  return ({crop:"裁剪图片",size:"图片尺寸",caption:"图片题注",link:"图片链接",metadata:"替代文本与图片信息"})[task] ?? "图片";
}

/** @param source - Measured source at task start. @returns Mutable form values shared by both frameworks. */
export function blockMediaDraft(source: BlockMediaTask) {
  const {width,height} = source.frame.rect;
  return { ...readMediaPresentation(source.target.node.attrs.media), width:String(Math.round(width)), height:String(Math.round(height)) };
}

/**
 * @param source - Opening dimensions preserve the original ratio.
 * @param draft - Current lock and size values.
 * @param axis - Edited field.
 * @param value - Partial numeric input.
 * @returns Updated form, including the opposite dimension when locked.
 */
export function blockMediaDimension(source: BlockMediaTask, draft: ReturnType<typeof blockMediaDraft>, axis: "width" | "height", value: string | number) {
  const next = {...draft,[axis]:String(value)};
  const {width,height} = source.frame.rect, number = Number(value);
  if (draft.lockAspectRatio && number > 0 && width > 0 && height > 0) {
    next[axis === "width" ? "height" : "width"] = String(Math.round(axis === "width" ? number*height/width : number*width/height));
  }
  return next;
}

/**
 * @param editor - Current document and permissions.
 * @param source - Original object identity and measured bounds.
 * @param draft - Edited display attributes.
 * @param result - Optional crop tool projection in original image coordinates.
 * @returns An error key, null while crop measurements are pending, or an empty string after one atomic edit.
 */
export function applyBlockMedia(editor: Editor, source: BlockMediaTask, draft: ReturnType<typeof blockMediaDraft>, result?: QuireKitImageCropResult | null) {
  const {task,target,maximumWidth} = source;
  let patch: Partial<BlockMediaPresentation>;
  if (task === "size") {
    const width = Number(draft.width), height = Number(draft.height);
    if (!Number.isFinite(width) || !Number.isFinite(height) || width < 32 || height < 24 || width > maximumWidth || height > 4000) return "宽度应为 32–{max} px，高度应为 24–4000 px";
    patch = { width,height,lockAspectRatio:draft.lockAspectRatio };
  } else if (task === "crop") {
    if (!result) return null;
    const {width} = source.frame.rect;
    const ratio = draft.rotation % 180 ? result.outputSize.width/result.outputSize.height : result.outputSize.height/result.outputSize.width;
    patch = {crop:result.crop,width,height:Math.max(24,width*ratio)};
  } else if (task === "link") {
    if (draft.href && !/^(https?:\/\/|mailto:)/iu.test(draft.href)) return "请输入 http、https 或邮件链接";
    patch = {href:draft.href};
  } else patch = task === "caption" ? {caption:draft.caption} : {alt:draft.alt};
  return updateBlockMedia(editor,target,patch) ? "" : "图片已变化，请关闭后重新选择";
}
