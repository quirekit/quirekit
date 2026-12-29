import { useContext, useId, useLayoutEffect, useRef, useState } from "react";
import type { ImageLoadState } from "@quirekit/ui/shared";
import { QuireButton } from "../button/button";
import { useQuireKitMessages } from "../providers/context";
import { QuireIcon } from "../providers/icon";
import { cx } from "../shared/classes";
import { fetchPriorityAttribute } from "../shared/react";
import { ImageGroup } from "./group";
import { QuireImagePreview } from "./preview";
import type { QuireImageProps } from "./types";

/** @param props - Responsive image and recovery policy. @returns An independently keyed request. */
export function QuireImage(props: QuireImageProps) {
  const { src, srcSet, sizes, fallback, crossOrigin, referrerPolicy } = props;
  return <ImageRequest key={JSON.stringify([src, srcSet, sizes, fallback, crossOrigin, referrerPolicy])} {...props} />;
}

/** @param props - Active source and presentation. @returns Image content through retry, fallback and preview. */
function ImageRequest({ src, alt, srcSet, sizes, fallback, width, height, aspectRatio, fit = "cover", position = "center",
  loading = "lazy", decoding = "async", fetchPriority = "auto", crossOrigin, referrerPolicy, preview, previewHint = true,
  previewOptions, previewSrc, previewId, onLoad, onError, onPreview, placeholder, renderError, style, className, title, ...attrs }: QuireImageProps) {
  const [status, change] = useState<ImageLoadState>("loading");
  const [alternate, setFallback] = useState(false);
  const [selected, select] = useState("");
  const [attempt, retry] = useState(0);
  const group = useContext(ImageGroup);
  const root = useRef<HTMLSpanElement>(null);
  const media = useRef<HTMLImageElement>(null);
  const previous = useRef("");
  const id = useId();
  const text = useQuireKitMessages("image");
  const source = alternate && fallback ? fallback : src;
  const item = { id: previewId ?? id, src: previewSrc || selected || src, alt, ...(title && { title }) };
  const canPreview = !!preview && !alternate && status !== "error";
  const state = { src: source, fallback: alternate };
  /** @param image - Decoded candidate, including responsive source changes. */
  function loaded(image: HTMLImageElement) {
    const url = image.currentSrc || image.src;
    if (!image.naturalWidth || image !== media.current || previous.current === url) return;
    previous.current = url;
    change("loaded");
    if (!alternate) select(url);
    onLoad?.(image);
  }
  /** @param error - Current request failure. */
  function failed(error: Event) {
    if (previous.current === "!error") return;
    previous.current = "!error";
    onError?.(error);
    if (!alternate && fallback && fallback !== src) { setFallback(true); change("loading"); }
    else change("error");
  }
  /** Reset recovery state and initiate a new resource fetch. */
  function restart() { retry(value => value + 1); setFallback(false); change("loading"); select(""); }
  useLayoutEffect(() => {
    const image = media.current;
    if (image?.complete) {
      if (image.naturalWidth) loaded(image);
      else failed(new Event("error"));
    }
    return () => { previous.current = ""; };
  }, [source, attempt]);
  useLayoutEffect(() => {
    if (canPreview && root.current) return group?.register({ element: root.current, item });
  }, [group, canPreview, item.id, item.src, alt, title]);
  return <QuireImagePreview {...previewOptions} items={[item]}>{({ open }) =>
    <span ref={root} {...attrs} title={title} className={cx("qk-image", className)} data-state={status}
      data-fallback={alternate || undefined} aria-busy={status === "loading" || undefined}
      data-sized-width={width !== undefined || undefined} data-sized-height={height !== undefined || undefined}
      style={{ width, height, aspectRatio, ...style }}>
      <img key={source + ":" + attempt} ref={media} src={source} alt={alt} srcSet={alternate ? undefined : srcSet}
        sizes={alternate ? undefined : sizes} {...{ decoding, loading, [fetchPriorityAttribute]: fetchPriority, crossOrigin, referrerPolicy }}
        width={typeof width === "number" ? width : undefined} height={typeof height === "number" ? height : undefined}
        className="qk-image__media" data-load-state={status} style={{ objectFit: fit, objectPosition: position }}
        onLoad={event => loaded(event.currentTarget)} onError={event => { if (event.currentTarget === media.current) failed(event.nativeEvent); }} />
      {status === "loading" && <span className="qk-image__placeholder" role="status">
        {(typeof placeholder === "function" ? placeholder(state) : placeholder) ??
          <><QuireIcon name="image" size={24} /><span className="sr-only">{text.loading}</span></>}
      </span>}
      {status === "error" && <span className="qk-image__error" role="status">
        {renderError?.({ ...state, retry: restart }) ?? <><QuireIcon name="image" size={24} /><span>{text.failed}</span>
          <QuireButton variant="outline" onClick={restart}>{text.retry}</QuireButton></>}
      </span>}
      {canPreview && status === "loaded" && <button type="button" className="qk-image__trigger"
        aria-label={text.preview(title || alt || undefined)} onClick={event => {
          onPreview?.(event);
          if (!event.defaultPrevented && !group?.open(item.id, event.currentTarget, previewOptions)) open(0);
        }}>{previewHint && <span className="qk-image__hint"><QuireIcon name="zoomIn" size={16} />{text.previewHint}</span>}</button>}
    </span>}
  </QuireImagePreview>;
}
