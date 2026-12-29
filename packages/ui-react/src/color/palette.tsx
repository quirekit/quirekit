import { QuireIcon } from "../providers/icon";
import { ColorPicker, useColorPickerContext } from "@ark-ui/react/color-picker";
import { quireDocumentColorRows } from "@quirekit/ui/shared";
import type { CSSProperties } from "react";
import { withRef } from "../shared/react";
import { useQuireKitMessages } from "../providers/context";
import { cx } from "../shared/classes";
import type { QuireColorPaletteProps } from "./types";

/** @param color - CSS color. @returns White swatches need a visible border. */
function white(color: string) {
  return ["#fff", "#ffffff", "rgb(255,255,255)", "rgba(255,255,255,1)"].includes(color.replace(/\s/g, "").toLowerCase());
}

/** @returns Shared arrow for a menu or a button. */
export function MoreLabel() {
  return <><span>{useQuireKitMessages("colorPicker").more}</span>
    <QuireIcon className="qk-color-picker__more-icon" name="chevronRight" /></>;
}

/** @param props - Ordered palette and document actions. @returns Swatches and optional recent colors. */
export const QuireColorPalette = /* @__PURE__ */ withRef(function QuireColorPalette({ colors = quireDocumentColorRows.slice(0, 4), recentColors = [], closeOnCommit = true,
  swatchesOnly = false, swatchLabel, resetActive = false, resetLabel, allowReset = true, showMore = true, onCommit, onReset, onMore, renderMore,
  style, className, ...attrs }: QuireColorPaletteProps) {
  const text = useQuireKitMessages("colorPicker");
  const api = useColorPickerContext();
  const current = api.value.toString("hex");
  const disabled = !!api.getSwatchTriggerProps({ value: current }).disabled;
  /** @param items - Flat color list in row order. @returns Selectable swatches. */
  function swatches(items: readonly string[]) {
    return items.map((color, index) => <ColorPicker.SwatchTrigger key={index} value={color} aria-label={swatchLabel?.(color) ?? color}
      {...(resetActive && { "data-state": "unchecked" })} className="qk-color-picker__swatch-trigger" style={{ color: white(color) ? "var(--qk-color-border-strong)" : color }}
      onClick={() => {
        if (disabled) return;
        onCommit?.(color.toUpperCase());
        if (closeOnCommit) api.setOpen(false);
      }}>
      <ColorPicker.Swatch value={color} respectAlpha className={cx("qk-color-picker__swatch", white(color) && "qk-color-picker__swatch--white")} />
    </ColorPicker.SwatchTrigger>);
  }
  return <section {...attrs} className={cx(swatchesOnly ? "qk-color-picker__swatches" : "qk-color-picker__palette", className)} aria-label={text.palette}
    style={{ "--qk-color-picker-columns": Math.max(1, ...colors.map(row => row.length)), ...style } as CSSProperties}
    data-reset-active={String(resetActive)}>
    {!swatchesOnly && <div className="qk-color-picker__current" role="status">
      {resetActive ? <span className="qk-color-picker__none-swatch" aria-hidden="true" />
        : <ColorPicker.ValueSwatch respectAlpha className={cx("qk-color-picker__current-swatch", white(current) && "qk-color-picker__swatch--white")} />}
      <span className="qk-color-picker__current-label">{text.current}</span>
    </div>}
    {!swatchesOnly && !!recentColors.length && <div className="qk-color-picker__section">
      <h3 className="qk-color-picker__section-title">{text.recent}</h3>
      <ColorPicker.SwatchGroup className="qk-color-picker__recent-grid">{swatches(recentColors)}</ColorPicker.SwatchGroup>
    </div>}
    <div className="qk-color-picker__section">
      {!swatchesOnly && <h3 className="qk-color-picker__section-title">{text.palette}</h3>}
      <ColorPicker.SwatchGroup className="qk-color-picker__palette-grid">{swatches(colors.flat())}</ColorPicker.SwatchGroup>
    </div>
    {!swatchesOnly && <div className="qk-color-picker__palette-actions">
      {allowReset && <button type="button" className="qk-color-picker__reset" disabled={disabled} aria-pressed={resetActive}
        data-state={resetActive ? "checked" : undefined} onClick={() => { onReset?.(); if (closeOnCommit) api.setOpen(false); }}>
        <span className="qk-color-picker__none-swatch" aria-hidden="true" /><span>{resetLabel ?? text.reset}</span>
      </button>}
      {showMore && (renderMore ? renderMore(disabled) : <button type="button" className="qk-color-picker__more"
        disabled={disabled} onClick={onMore}><MoreLabel /></button>)}
    </div>}
  </section>;
});
