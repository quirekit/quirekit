import { useCallback, useImperativeHandle, useLayoutEffect, useRef } from "react";
import { withRef } from "../../shared/react";
import { ImagePreviewGroup } from "../../image/group";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { AttachmentActions, QuireAttachment } from "./file";
import { HorizontalStrip } from "./strip";
import type { QuireAttachmentsProps } from "./types";

/** @param props - Ordered files and shared gallery options. @returns A labelled collection with stable per-file focus. */
export const QuireAttachments = /* @__PURE__ */ withRef(function QuireAttachments({ items, layout = "list", preview = true, label, onAction, ref,
  className, ...rest }: QuireAttachmentsProps) {
  const text = useQuireKitMessages("attachment");
  const root = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => root.current!, []);
  const previous = useRef(items);
  const removed = useRef<string | undefined>(undefined);
  // Capture focus just before React detaches a file. Ordinary progress changes
  // preserve keyed nodes and do not inspect focus or scan the DOM.
  const track = useCallback((element: HTMLDivElement | null) => {
    const group = root.current;
    if (element || !group) return;
    // Both React versions call the ref with null before removing the node.
    const active = group.ownerDocument.activeElement;
    if (active && group.contains(active)) removed.current = active.closest<HTMLElement>("[data-attachment-id]")?.dataset.attachmentId;
  }, []);
  useLayoutEffect(() => {
    const id = removed.current;
    removed.current = undefined;
    const before = previous.current;
    previous.current = items;
    const group = root.current;
    if (!group || id === undefined || items.some(item => item.id === id)) return;
    const doc = group.ownerDocument;
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    const index = before.findIndex(item => item.id === id);
    const remaining = group.querySelectorAll<HTMLElement>("[data-attachment-id]");
    const next = remaining[Math.min(index, remaining.length - 1)];
    (next?.querySelector<HTMLElement>("button:not(:disabled)") ?? group).focus({ preventScroll: true });
  }, [items]);
  return <ImagePreviewGroup fallbackRef={root} actions={({ item }) => {
    const active = item && items.find(entry => entry.id === item.id);
    return active && <AttachmentActions item={active} onAction={onAction} />;
  }}>
    <div {...rest} ref={root} className={cx("qk-attachments", className)} data-layout={layout}
      role="group" aria-label={label ?? text.attachments} tabIndex={-1}>
      <HorizontalStrip enabled={layout === "strip"}>
        <div className="qk-attachments__items">
          {items.map(item => <QuireAttachment key={item.id} ref={track} item={item} layout={layout}
            preview={preview} onAction={onAction} />)}
        </div>
      </HorizontalStrip>
    </div>
  </ImagePreviewGroup>;
});
