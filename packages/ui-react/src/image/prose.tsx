import { useContext, useLayoutEffect, useRef, useState } from "react";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import { ImageGroup, ImagePreviewGroup, ProseGroup } from "./group";
import { QuireImage } from "./image";
import type { QuireImageProps, QuireProseProps } from "./types";

/** @param props - Reading surface and image group. @returns An isolated document region. */
export function QuireProse({ as: Element = "div", density, tableWidth, imagePreviewOptions, className, ...attrs }: QuireProseProps) {
  const root = useRef<HTMLElement>(null);
  return <ImagePreviewGroup prose fallbackRef={root} {...imagePreviewOptions}>
    <Element {...attrs} ref={node => { root.current = node; }} className={cx("qk-prose",
      density === "compact" && "qk-prose--compact", tableWidth === "content" && "qk-prose--table-content", className)} />
  </ImagePreviewGroup>;
}

/** @param props - Inline source. @returns A gallery member that respects links and embedded UI islands. */
export function QuireProseImage({ className, style, preview = true, fit = "contain", renderError, ...props }: QuireImageProps) {
  const group = useContext(ProseGroup);
  const text = useQuireKitMessages("prose");
  const root = useRef<HTMLSpanElement>(null);
  const [linked, setLinked] = useState(false);
  useLayoutEffect(() => { setLinked(!!root.current?.closest("a,button,[role=link],[role=button]")); }, []);
  const width = Number(props.width);
  const height = Number(props.height);
  const intrinsic = Number.isFinite(width + height) && width > 0 && height > 0 && props.aspectRatio === undefined;
  return <span ref={root} style={style} className={cx("qk-prose-image", className)} data-qk-not-prose="" data-qk-not-typography="">
    <ImageGroup.Provider value={group}>
      <QuireImage {...props} {...(intrinsic && { width, height: "auto", aspectRatio: width + " / " + height })}
        fit={fit} preview={preview && !linked} renderError={linked ? () => <span>{text.imageFailed}</span> : renderError} />
    </ImageGroup.Provider>
  </span>;
}
