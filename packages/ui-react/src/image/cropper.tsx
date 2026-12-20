import { ImageCropper, useImageCropper } from "@ark-ui/react/image-cropper";
import { equalImageCrop, exportImageCrop, fullImageCrop, isImageCrop, projectImageCrop, readImageCrop,
  type QuireKitImageCrop, type QuireKitImageCropResult, type QuireKitImageCropSize } from "@quirekit/ui/shared";
import { useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { inertAttribute, withRef } from "../shared/react";
import { QuireButton } from "../button/button";
import { QuireSegmented, QuireSlider } from "../fields";
import { useQuireKitMessages } from "../providers/context";
import { QuireSelect } from "../select/select";
import { useControllable } from "../shared/state";
import type { QuireImageCropperProps } from "./types";

/** @param props - Original asset, constraints and public API. @returns A session scoped to one resource. */
export const QuireImageCropper = /* @__PURE__ */ withRef(function QuireImageCropper(props: QuireImageCropperProps) {
  return <Cropper key={JSON.stringify([props.src, props.crossOrigin, props.referrerPolicy])} {...props} />;
});

/** @param props - One decoded resource. @returns Editing controls and a measured viewport. */
const Cropper = /* @__PURE__ */ withRef(function Cropper({ value, defaultValue, onValueChange, aspectRatio, onAspectRatioChange, toolbar = true,
  grid = true, fixedCropArea = false, height = 360, disabled = false, children, ref, ...props }: QuireImageCropperProps) {
  const { src, crossOrigin, referrerPolicy } = props;
  const text = useQuireKitMessages("imageCropper");
  const [ratio, changeRatio] = useControllable(aspectRatio, undefined, onAspectRatioChange);
  const [mode, changeMode] = useState("frame");
  const [image, decoded] = useState<HTMLImageElement>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const [width, measure] = useState(0);
  const [revision, restart] = useState(0);
  const [result, change] = useState<QuireKitImageCropResult | null>(null);
  const [zoom, scale] = useState(1);
  const stage = useRef<HTMLDivElement>(null);
  const session = useRef<{ zoom: (value: number) => void; read: () => QuireKitImageCropResult | null }>(null);
  const initial = useRef(value ?? defaultValue ?? fullImageCrop);
  const restore = useRef(false);
  const fixed = fixedCropArea || mode === "pan";
  const limit = Number.isFinite(height) ? Math.max(80, height) : 360;
  const factor = image ? Math.min(width / image.naturalWidth, limit / image.naturalHeight) : 0;
  const size = image && factor > 0 && { width: image.naturalWidth * factor, height: image.naturalHeight * factor };
  /** @param crop - New initial source bounds. */
  function replace(crop: QuireKitImageCrop) {
    initial.current = crop;
    change(null);
    scale(1);
    restart(previous => previous + 1);
  }
  /** Reset the largest usable crop without losing the selected aspect ratio. */
  function reset() { if (!disabled) replace(fullImageCrop); }
  useImperativeHandle(ref, () => ({
    reset, getCrop: () => session.current?.read() ?? null,
    async getCroppedImage(options) {
      const source = session.current;
      const current = source?.read();
      if (!image || !current) throw new Error("Image cropper is not ready.");
      const blob = await exportImageCrop(image, current, options ?? {});
      if (session.current !== source) throw new Error("Image cropper source changed during export.");
      return blob;
    }
  }));
  useLayoutEffect(() => {
    const next = value ?? (revision === 0 ? initial.current : fullImageCrop);
    if (!isImageCrop(next)) { props.onError?.(new RangeError("Invalid image crop.")); return; }
    if (!equalImageCrop(next, initial.current)) replace(next);
  }, [value]);
  useLayoutEffect(() => {
    const source = new Image();
    if (crossOrigin !== undefined) source.crossOrigin = crossOrigin;
    if (referrerPolicy !== undefined) source.referrerPolicy = referrerPolicy;
    source.onerror = () => { fail(true); props.onError?.(new Error("Image cropper source could not be loaded.")); };
    source.onload = () => {
      if (source.naturalWidth && source.naturalHeight) decoded(source);
      else source.onerror?.(new Event("error"));
    };
    if (src) source.src = src;
    else source.onerror(new Event("error"));
    return () => { source.onload = source.onerror = null; source.removeAttribute("src"); };
  }, [attempt]);
  useLayoutEffect(() => {
    const element = stage.current!;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      // A second resize may arrive after the old selection was detached but before its replacement is ready.
      const doc = element.ownerDocument;
      if (doc.activeElement !== doc.body) restore.current = element.contains(doc.activeElement);
      measure(entry.contentRect.width);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  const choices = [{ value: "free", label: text.free }, { value: "1", label: "1:1" },
    { value: String(4 / 3), label: "4:3" }, { value: String(16 / 9), label: "16:9" }];
  const validRatio = ratio && ratio > 0 && Number.isFinite(ratio) ? ratio : undefined;
  if (validRatio && !choices.some(item => item.value === String(validRatio))) choices.push({ value: String(validRatio), label: text.custom });
  return <section className="qk-image-cropper" aria-label={text.label} data-disabled={disabled ? "" : undefined}>
    {toolbar && <div className="qk-image-cropper__toolbar">
      {!fixedCropArea && <QuireSegmented value={mode} onValueChange={next => changeMode(next ?? "frame")} label={text.label}
        items={[{ value: "frame", label: text.frame }, { value: "pan", label: text.pan }]} disabled={disabled || !result} />}
      <QuireSelect value={validRatio ? String(validRatio) : "free"} label={text.aspectRatio} items={choices} disabled={disabled || !result}
        className="qk-image-cropper__ratio" onValueChange={next => changeRatio(!next || next === "free" ? undefined : Number(next))} />
      <QuireButton className="qk-image-cropper__reset" variant="outline" onClick={reset} disabled={disabled || !result}>{text.reset}</QuireButton>
    </div>}
    <div ref={stage} className="qk-image-cropper__stage" style={{ minHeight: Math.min(160, limit) }}>
      {failed ? <div className="qk-image-cropper__status" role="alert"><span>{text.unavailable}</span>
        <QuireButton disabled={disabled} variant="outline" onClick={() => { decoded(undefined); fail(false); retry(n => n + 1); }}>{text.retry}</QuireButton></div>
        : size ? <Session key={[revision, size.width, size.height, fixed, validRatio].join(":")} {...props} {...{ size, disabled, grid, fixed, crossOrigin, referrerPolicy }}
          initial={isImageCrop(initial.current) ? initial.current : fullImageCrop} ratio={validRatio} session={session}
          onError={error => { change(null); fail(true); props.onError?.(error); }}
          report={(next, percent, first) => {
            initial.current = next.crop;
            scale(percent);
            change(next);
            if (!value || !equalImageCrop(next.crop, value)) onValueChange?.(next.crop);
            props.onChange?.(next);
            if (first) {
              props.onReady?.(next);
              const node = stage.current;
              if (restore.current && !disabled && node && node.ownerDocument.activeElement === node.ownerDocument.body) {
                node.querySelector<HTMLElement>('[data-part="selection"]')?.focus({ preventScroll: true });
              }
              restore.current = false;
            }
          }} /> : <div className="qk-image-cropper__status" role="status">{text.loading}</div>}
    </div>
    {toolbar && <div className="qk-image-cropper__footer">
      <QuireSlider value={[Math.round(zoom * 100)]} label={text.zoom} min={100} max={500} step={1} unit="%"
        className="qk-image-cropper__zoom" disabled={disabled || !result} onValueChange={values => session.current?.zoom((values[0] ?? 100) / 100)} />
      {result && <span className="qk-image-cropper__dimensions">{result.outputSize.width} × {result.outputSize.height} px</span>}
    </div>}
    <p className="qk-image-cropper__help">{fixed ? text.panInstructions : text.instructions}</p>
    {children?.({ result, reset })}
  </section>;
});

/** @param props - Fixed size and initial crop. @returns An Ark session for this measurement. */
function Session({ src, alt, initial, ratio, fixed, size, grid, disabled, crossOrigin, referrerPolicy, session, report, onError }: QuireImageCropperProps & {
  initial: QuireKitImageCrop; size: QuireKitImageCropSize; ratio: number | undefined; fixed: boolean;
  session: React.RefObject<{ zoom: (value: number) => void; read: () => QuireKitImageCropResult | null } | null>;
  report: (result: QuireKitImageCropResult, zoom: number, first: boolean) => void;
}) {
  const copy = useQuireKitMessages("imageCropper");
  const seen = useRef(false);
  const [seed] = useState(initial);
  const api = useImageCropper({
    initialCrop: projectImageCrop(seed, size, ratio), ...(ratio && { aspectRatio: ratio }),
    minWidth: 1, minHeight: 1, minZoom: 1, maxZoom: 5, fixedCropArea: fixed,
    translations: { rootLabel: copy.root(alt), rootRoleDescription: copy.label, previewLoading: copy.loading,
      previewDescription: () => alt, selectionLabel: () => copy.selection, selectionRoleDescription: copy.selection,
      selectionInstructions: fixed ? copy.panInstructions : copy.instructions,
      selectionValueText: ({ width, height }) => Math.round(width) + " × " + Math.round(height) }
  });
  const ready = !!(api.naturalSize.width && api.viewportRect.width && api.crop.width);
  const result = ready ? readImageCrop(api, size) : null;
  const live = useRef({ api, result });
  useLayoutEffect(() => { live.current = { api, result }; });
  useImperativeHandle(session, () => ({ zoom: value => { if (!disabled) live.current.api.setZoom(value); }, read: () => live.current.result }), [disabled]);
  useLayoutEffect(() => {
    if (result) { report(result, api.zoom, !seen.current); seen.current = true; }
  }, [ready, api.zoom, api.crop.x, api.crop.y, api.crop.width, api.crop.height, api.offset.x, api.offset.y]);
  return <ImageCropper.RootProvider value={api} inert={inertAttribute(disabled)} className="qk-image-cropper__session" style={{ ...size }}>
    <div className="qk-image-cropper__viewport"><ImageCropper.Viewport className="qk-image-cropper__viewport">
      <ImageCropper.Image src={src} crossOrigin={crossOrigin} referrerPolicy={referrerPolicy} className="qk-image-cropper__image"
        onError={() => onError?.(new Error("Image cropper source became unavailable."))} />
      <ImageCropper.Selection className="qk-image-cropper__selection" onKeyDownCapture={event => {
        if (!ratio || !event.altKey || fixed || disabled || !/^Arrow(Left|Right|Up|Down)$/.test(event.key)) return;
        event.preventDefault();
        event.stopPropagation();
        const step = event.ctrlKey || event.metaKey ? 50 : event.shiftKey ? 10 : 1;
        api.resize(/Left|Right/.test(event.key) ? "e" : "s", step * (/Left|Up/.test(event.key) ? -1 : 1));
      }}>
        {grid && <><ImageCropper.Grid axis="horizontal" className="qk-image-cropper__grid" /><ImageCropper.Grid axis="vertical" className="qk-image-cropper__grid" /></>}
        {!fixed && (["n","e","s","w","ne","se","sw","nw"] as const).map(position =>
          <ImageCropper.Handle key={position} position={position} className="qk-image-cropper__handle"><span /></ImageCropper.Handle>)}
      </ImageCropper.Selection>
    </ImageCropper.Viewport></div>
  </ImageCropper.RootProvider>;
}
