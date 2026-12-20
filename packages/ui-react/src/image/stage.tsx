import { createPreviewGestures, type createImageTransform, type QuireKitImagePreviewItem } from "@quirekit/ui/shared";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireButton } from "../button/button";
import { useQuireKitMessages } from "../providers/context";

/** @param props - Active preview and its synchronous gesture model. @returns The fitted gesture surface. */
export function Stage({ item, api, navigate }: {
  item: QuireKitImagePreviewItem; api: ReturnType<typeof createImageTransform>; navigate: (delta: number) => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const [dragging, drag] = useState(false);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const messages = useQuireKitMessages("imagePreview");
  const nav = useRef(navigate);
  useLayoutEffect(() => { nav.current = navigate; });
  const { state } = api;
  const gestures = useMemo(() => createPreviewGestures({ get value() { return el.current; } }, {
    ...api, ready: { get value() { return state.ready; } }, scale: { get value() { return state.scale; } },
    fitRatio: { get value() { return api.fitRatio(); } }, offset: { get value() { return state.offset; } }
  }, delta => nav.current(delta), drag), [api, state]);
  useLayoutEffect(() => {
    const element = el.current!;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) api.resize({ width: Math.max(1, entry.contentRect.width - 32), height: Math.max(1, entry.contentRect.height - 48) });
    });
    observer.observe(element);
    element.addEventListener("wheel", gestures.wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", gestures.wheel);
      gestures.dispose();
    };
  }, [api, gestures]);
  return <div ref={el} className="qk-image-preview__stage" data-zoom={state.scale} data-angle={state.angle}
    data-x={state.offset.x} data-y={state.offset.y} data-ready={state.ready} data-zoomed={state.scale > api.fitRatio() + .001}
    data-dragging={dragging} onPointerDown={e => gestures.down(e.nativeEvent)} onPointerMove={e => gestures.move(e.nativeEvent)}
    onPointerUp={e => gestures.end(e.nativeEvent)} onPointerCancel={e => gestures.end(e.nativeEvent)}
    onLostPointerCapture={e => gestures.end(e.nativeEvent)} onDoubleClick={e => gestures.doubleClick(e.nativeEvent)}>
    <img key={attempt} src={item.src} alt={item.alt} className="qk-image-preview__image"
      style={{ ...api.imageStyle(), backgroundColor: item.background }} draggable={false}
      data-load-state={failed ? "error" : state.ready ? "loaded" : "loading"} decoding="async"
      onLoad={({ currentTarget }) => api.load({ width: currentTarget.naturalWidth, height: currentTarget.naturalHeight })}
      onError={() => fail(true)} />
    {!state.ready && <div className="qk-image-preview__status" role={failed ? "alert" : "status"}>
      {failed ? <><span>{messages.unavailable}</span><QuireButton variant="outline" onPointerDown={e => e.stopPropagation()}
        onDoubleClick={e => e.stopPropagation()} onClick={() => { fail(false); retry(n => n + 1); }}>{messages.retry}</QuireButton></>
        : <><span className="qk-image-preview__loading" aria-hidden="true" />{messages.loading}</>}
    </div>}
  </div>;
}
