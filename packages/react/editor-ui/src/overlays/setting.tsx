import { useId, useRef } from "react";
import { QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger } from "@quirekit/ui-react";
import type { EditorUISettingPopoverProps } from "./types";

/** @param props - Name, current value and controls of one setting. @returns One line with the value and its picture; either opens the controls. */
export function EditorUISettingPopover({ label, text, swatch, disabled = false, children }: EditorUISettingPopoverProps) {
  const row = useRef<HTMLLabelElement>(null), value = useId();
  return <QuirePopoverRoot placement="bottom-end" onInteractOutside={event => {
    // The line itself closes the popover with the click that follows.
    if (row.current?.contains(event.detail.originalEvent.target as Node)) event.preventDefault();
  }}>
    <label ref={row} className="qk-editor-setting-row qk-layout-row"><span>{label}</span>
      <span className="qk-editor-setting-row__value"><span id={value}>{text}</span>
        <QuirePopoverTrigger asChild>
          <button type="button" className="qk-color-picker__trigger qk-color-picker__trigger--md" aria-label={label} aria-describedby={value} disabled={disabled}>
            {swatch === null ? <span className="qk-color-picker__trigger-none"/>
              : <span className="qk-editor-setting-row__swatch" {...typeof swatch === "string" && {style:{backgroundImage:swatch}}}>{typeof swatch !== "string" && swatch}</span>}
          </button>
        </QuirePopoverTrigger></span></label>
    <QuirePopoverContent className="qk-editor-setting-popover" aria-label={label} width="264px" showArrow={false}>{children}</QuirePopoverContent>
  </QuirePopoverRoot>;
}
