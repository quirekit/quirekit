import { ColorPicker } from "@ark-ui/react/color-picker";
import { Popover } from "@ark-ui/react/popover";
import { defaultControlSize, parseQuireColor, quireColorPickerFallbackValue, serializeQuireColor } from "@quirekit/ui/shared";
import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { withRef } from "../shared/react";
import { ModalOwner, Overlay, useQuireKitMessages } from "../providers/context";
import { useModalOwner } from "../providers/modal";
import { ThemePortal } from "../providers/portal";
import { SurfaceScope, useSurfaceDepth } from "../providers/surface";
import { cx } from "../shared/classes";
import { useControllable } from "../shared/state";
import { useAdaptivePresentation } from "../shared/presentation";
import { QuireColorPickerSheet } from "./sheet";
import { QuireColorEditor } from "./editor";
import { MoreLabel, QuireColorPalette } from "./palette";
import type { QuireColorPickerProps, QuireColorPickerRootProps } from "./types";

/** @param props - String colors and optional independent open state. @returns Shared machine for palette and editor. */
export const QuireColorPickerRoot = /* @__PURE__ */ withRef(function QuireColorPickerRoot({ value, defaultValue, placement = "bottom-start", onValueChange, onValueChangeEnd, open,
  defaultOpen = false, onOpenChange, ...rest }: QuireColorPickerRootProps) {
  const { strategy = "fixed" } = useContext(Overlay);
  const owner = useModalOwner();
  const [visible, change] = useControllable(open, defaultOpen, onOpenChange);
  // A hex round trip would discard the hue of greys during a drag.
  const last = useRef<ReturnType<typeof parseQuireColor> | null>(null);
  const current = useMemo(() => {
    if (value === undefined) return;
    const parsed = parseQuireColor(value);
    return last.current && serializeQuireColor(last.current) === serializeQuireColor(parsed) ? last.current : parsed;
  }, [value]);
  return <ColorPicker.Root defaultFormat="hsba" closeOnSelect={false} data-qk-scope="color-picker" lazyMount unmountOnExit
    {...rest} open={owner.ready && visible} onOpenChange={e => { if (owner.ready) change(e.open); }}
    positioning={{ strategy, placement, gutter: 6, flip: true, slide: true, hideWhenDetached: true }}
    defaultValue={parseQuireColor(defaultValue)} {...(current && { value: current })}
    onValueChange={e => { last.current = e.value; onValueChange?.(serializeQuireColor(e.value)); }}
    onValueChangeEnd={e => onValueChangeEnd?.(serializeQuireColor(e.value))} />;
});

/** @param props - Preset and precision settings. @returns A resettable color picker with a nested editor. */
export const QuireColorPicker = /* @__PURE__ */ withRef(function QuireColorPicker({ value, defaultValue = quireColorPickerFallbackValue, resetActive, onResetActiveChange,
  open, defaultOpen = false, onOpenChange, onValueChange, onValueChangeEnd, onCommit, onReset, label, size = defaultControlSize,
  contentAttributes, portalled, portalTarget, renderTrigger, boundTrigger, colors, recentColors, resetLabel, allowReset, showMore,
  showAlpha, showEyedropper, inputFormats, defaultInputFormat, formatContentAttributes, ...root }: QuireColorPickerProps) {
  const text = useQuireKitMessages("colorPicker");
  const modal = useContext(ModalOwner);
  const depth = useSurfaceDepth();
  const { strategy = "fixed" } = useContext(Overlay);
  const [editor, edit] = useState(false);
  const [visible, changeOpen] = useControllable(open, defaultOpen, onOpenChange);
  const control = useRef<HTMLDivElement>(null);
  const anchorEl = useCallback(() => control.current?.querySelector<HTMLElement>('[data-part="trigger"]') ?? null, []);
  const surface = useAdaptivePresentation(control, "auto", visible);
  const bottom = surface.resolved === "bottom";
  // Keep the drawer mounted through exit, but release the trigger as soon as it closes.
  const sheetMounted = bottom && surface.mounted;
  const [color, change] = useControllable(value, defaultValue, onValueChange);
  const [none, markReset] = useControllable(resetActive, false, onResetActiveChange);
  const previous = useRef(value);
  const pending = useRef<boolean | undefined>(undefined);
  /** @param active - Coalesce the swatch and color callbacks from a single click. */
  function reset(active: boolean) {
    if ((pending.current ?? none) === active) return;
    pending.current = active;
    markReset(active);
    queueMicrotask(() => { pending.current = undefined; });
  }
  useEffect(() => {
    if (!visible && !bottom) surface.completeExit();
    if (!visible && !sheetMounted) edit(false);
  }, [visible, bottom, sheetMounted]);
  useLayoutEffect(() => {
    // A quick reopen can reuse the drawer before its previous exit finishes.
    if (visible) edit(false);
  }, [visible]);
  useEffect(() => {
    if (previous.current !== value && resetActive === undefined && none) markReset(false);
    previous.current = value;
  }, [value, resetActive, none, markReset]);
  const { class: extra, ...attrs } = contentAttributes ?? {};
  const palette = { colors, recentColors, resetLabel, allowReset, showMore, resetActive: none };
  const precision = { showAlpha, showEyedropper, inputFormats, defaultInputFormat, formatContentAttributes };
  const style = colors ? { "--qk-color-picker-columns": Math.max(1, ...colors.map(row => row.length)) } as CSSProperties : undefined;
  const title = label ?? text.label;
  return <QuireColorPickerRoot {...root} {...(value === undefined ? {} : { value })} defaultValue={defaultValue}
    inline={sheetMounted && visible} open={surface.ready && visible} onOpenChange={changeOpen} onValueChange={v => { reset(false); change(v); }}
    onValueChangeEnd={v => { onValueChangeEnd?.(v); onCommit?.(v); }}>
    <ColorPicker.Control ref={control}>
      {boundTrigger ?? (renderTrigger ? <ColorPicker.Trigger asChild>{renderTrigger({ reset: none, value: color })}</ColorPicker.Trigger>
        : <ColorPicker.Trigger aria-label={title} className={"qk-color-picker__trigger qk-color-picker__trigger--" + size}>
          {none ? <span className="qk-color-picker__trigger-none" /> : <>
            <ColorPicker.TransparencyGrid className="qk-color-picker__trigger-grid" />
            <ColorPicker.ValueSwatch respectAlpha className="qk-color-picker__trigger-swatch" /></>}
        </ColorPicker.Trigger>)}
      <ColorPicker.HiddenInput />
    </ColorPicker.Control>
    {sheetMounted ? <QuireColorPickerSheet open={visible} editor={editor} title={title} anchorEl={anchorEl}
      portalled={portalled ?? true} {...(portalTarget && { portalTarget })} onBack={() => edit(false)}
      onOpenChange={changeOpen} onExitComplete={surface.completeExit}>
      {/* Only the drawer owns visibility and exit. ColorPicker.Content would
          register the inner element as the drawer's animation target. */}
      <ColorPicker.Context>{api => (
        <div {...api.getContentProps()} {...attrs} hidden={false} role={undefined}
          className={extra} data-editor-open={String(editor)} style={style}>
          {editor ? <QuireColorEditor {...precision} /> : <QuireColorPalette {...palette} closeOnCommit={false} onMore={() => edit(true)}
            onCommit={v => { reset(false); onCommit?.(v); changeOpen(false); }}
            onReset={() => { reset(true); onReset?.(); changeOpen(false); }} />}
        </div>
      )}</ColorPicker.Context>
    </QuireColorPickerSheet> : !bottom && <ThemePortal portalled={portalled ?? true} {...(portalTarget && { portalTarget })}>
      <ColorPicker.Positioner className={cx("qk-color-picker__positioner", modal && "qk-color-picker__positioner--modal")} style={depth}>
        <ColorPicker.Content {...attrs} aria-label={title} data-editor-open={String(editor)}
          className={cx("qk-color-picker__content", editor && "qk-color-picker__content--editor", extra)}
          style={style}>
          <SurfaceScope><Popover.Root open={editor} portalled={false} lazyMount unmountOnExit onOpenChange={e => edit(e.open)}
            positioning={{ strategy, placement: "right-start", gutter: 2, flip: ["left-start"], slide: true, overlap: true }}>
            <Popover.Anchor asChild>
              <QuireColorPalette {...palette}
                onCommit={v => { reset(false); onCommit?.(v); }} onReset={() => { reset(true); onReset?.(); }}
                renderMore={disabled => <Popover.Trigger className="qk-color-picker__more" disabled={disabled}><MoreLabel /></Popover.Trigger>} />
            </Popover.Anchor>
            <Popover.Positioner className="qk-color-picker__editor-positioner">
              <Popover.Content className="qk-color-picker__editor-panel" aria-label={text.more}>
                <QuireColorEditor {...precision}
                  showBack onBack={() => edit(false)} />
              </Popover.Content>
            </Popover.Positioner>
          </Popover.Root></SurfaceScope>
        </ColorPicker.Content>
      </ColorPicker.Positioner>
    </ThemePortal>}
  </QuireColorPickerRoot>;
});
