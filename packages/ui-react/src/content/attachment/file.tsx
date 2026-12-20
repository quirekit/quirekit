import { useEffect, useState } from "react";
import { attachmentActionIcons, attachmentActions, attachmentIsImage, attachmentMeta, attachmentNameParts, attachmentProgress } from "@quirekit/ui/shared";
import { withRef } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { QuireFileIcon, QuireProgress, QuireShimmer } from "../../display";
import { QuireImage } from "../../image/image";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { AttachmentActionsProps, QuireAttachmentProps } from "./types";

/** @param props - File and surface type. @returns Only explicit actions available for this file state. */
export function AttachmentActions({ item, overlay = false, onAction }: AttachmentActionsProps) {
  const text = useQuireKitMessages("attachment");
  const actions = attachmentActions(item);
  if (!actions.length) return null;
  return <div className="qk-attachment__actions">
    {actions.map(action => <QuireIconButton key={action} className="qk-attachment__action" size="xs" data-action={action}
      data-overlay={overlay || undefined} shape={overlay ? "circle" : "rounded"} variant={overlay ? "solid" : "ghost"}
      label={text.forFile(text[action], item.name)} title={text[action]} onClick={() => onAction?.({ attachmentId: item.id, action })}>
      <QuireIcon className="qk-attachment__action-icon" name={attachmentActionIcons[action]} size={16} />
    </QuireIconButton>)}
  </div>;
}

/** @param props - File metadata and allowed actions. @returns A file card with independent preview and transfer states. */
export const QuireAttachment = /* @__PURE__ */ withRef(function QuireAttachment({ item, layout = "list", preview = true, onAction, className, ...rest }: QuireAttachmentProps) {
  const text = useQuireKitMessages("attachment");
  const state = item.state ?? "ready";
  const progress = attachmentProgress(item.progress);
  const image = attachmentIsImage(item);
  const src = image && state !== "unavailable" ? item.thumbnailUrl || item.url : undefined;
  const [failedSource, setFailedSource] = useState<string>();
  useEffect(() => {
    if (failedSource && failedSource !== src) setFailedSource(undefined);
  }, [failedSource, src]);
  const failed = src !== undefined && failedSource === src;
  const status = item.statusText || (state !== "ready" ? text[state] : failed ? text.previewError : "");
  const compact = layout === "strip" || layout === "wrap";
  const thumbnail = layout === "grid" ? "100%" : "var(--qk-attachment-preview-size)";
  const meta = attachmentMeta(item);
  const name = attachmentNameParts(item.name);
  return <div {...rest} className={cx("qk-attachment", className)} data-layout={layout} data-compact={compact || undefined} data-state={state}
    data-preview-failed={failed} data-media={image ? "image" : "file"} data-attachment-id={item.id} data-source={item.source}>
    <div className="qk-attachment__preview">
      {src ? <QuireImage src={src} alt={item.alt ?? item.name} title={item.name} width={thumbnail}
        height={layout === "grid" ? 112 : thumbnail} preview={preview} previewSrc={item.url || src} previewId={item.id}
        previewHint={false} onError={() => setFailedSource(src)} onLoad={() => setFailedSource(undefined)}
        placeholder={<QuireIcon name="image" size={layout === "inline" ? 16 : 20} />}
        renderError={({ retry }) => <QuireIconButton className="qk-attachment__action" size="xs"
          label={text.forFile(text.previewRetry, item.name)} title={text.previewError} onClick={retry}>
          <QuireIcon className="qk-attachment__action-icon" name="refreshCw" size={16} />
        </QuireIconButton>} />
        : <QuireFileIcon name={item.name} mediaType={item.mediaType} size={layout === "inline" ? 18 : 28} />}
    </div>
    <div className="qk-attachment__content">
      <span className="qk-attachment__name" title={item.name} data-ending={name.end || undefined} dir="auto">
        {name.start}{name.end && <span className="qk-attachment__end"><bdi dir="ltr">{name.end}</bdi></span>}
      </span>
      {layout !== "inline" && !(compact && status) && meta && <span className="qk-attachment__meta">{meta}</span>}
      {status && <span className="qk-attachment__status" data-state={state} title={status}>
        {state === "uploading" && progress === null ? <QuireShimmer text={status} /> : <>
          {status}{state === "uploading" && progress !== null && <span> · {Math.round(progress)}%</span>}
        </>}
      </span>}
    </div>
    <AttachmentActions item={item} overlay={compact && image} onAction={onAction} />
    {state === "uploading" && progress !== null && <QuireProgress className="qk-attachment__progress" value={progress}
      label={text.forFile(text.uploading, item.name)} size="sm" showLabel={false} showValue={false} />}
  </div>;
});
