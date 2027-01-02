import { useState } from "react";
import type { MindMapLabelColor } from "@quirekit/mind-map";
import { mindLabelColorChoices, type MindEditorTranslate } from "@quirekit/mind-editor/controls";
import { QuireColorEditor, QuireColorPickerRoot, QuireIcon, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger, QuireToggleGroup } from "@quirekit/ui-react";

/** One label's colour control. */
interface LabelColorProps {
  /** Label being coloured. */ label: string;
  /** Its current colour; absent for the default. */ color: MindMapLabelColor | undefined;
  /** Whether the colour can only be read. */ disabled: boolean;
  /** Workspace language. */ t: MindEditorTranslate;
  /** @param choice - Picked preset name, `#rrggbb`, or `default`. */ onPick: (choice: string) => void;
}

/** @param props - Label, its colour and the pick handler. @returns A colour dot opening the label palette. */
export function LabelColor({ label, color, disabled, t, onPick }: LabelColorProps) {
  const [open, setOpen] = useState(false), [custom, setCustom] = useState(false), [draft, setDraft] = useState("");
  const { items, fill, value } = mindLabelColorChoices(t, color), name = t("labelColor", { label });
  /** @param visible - Requested visibility. Each opening starts from the stored colour. */
  function change(visible: boolean) {
    if (visible) { setCustom(value === "custom"); setDraft(fill); }
    setOpen(visible);
  }
  /** @param choice - Pressed choice. A preset is final; the custom choice opens the editor in place. */
  function pick(choice: string | undefined) {
    if (choice === "custom") { setCustom(true); return; }
    setOpen(false);
    if (choice && choice !== value) onPick(choice);
  }
  return <QuirePopoverRoot open={open} onOpenChange={change}>
    <QuirePopoverTrigger asChild>
      <button type="button" className="qk-mind-editor__label-color" disabled={disabled} aria-label={name} title={name}><span className="qk-mind-editor__label-dot" style={{ background: fill }}/></button>
    </QuirePopoverTrigger>
    <QuirePopoverContent showArrow={false}>
      <div className="qk-mind-editor__label-palette">
        <QuireToggleGroup label={name} items={items} value={[custom ? "custom" : value]} deselectable={false} variant="ghost" size="sm" columns={8}
          onValueChange={next => pick(next[0])}
          renderItem={(item, pressed) => {
            const background = items.find(choice => choice.value === item.value)?.fill;
            return background ? <span title={item.label} className={"qk-mind-editor__label-swatch" + (pressed ? " qk-mind-editor__marker-icon--selected" : "")} style={{ background }}/>
              : <span title={item.label} className="qk-mind-editor__label-custom"><QuireIcon name="colorScheme" size={16}/></span>;
          }}/>
        {custom && <QuireColorPickerRoot inline open value={draft} onValueChange={setDraft} onValueChangeEnd={onPick}>
          <QuireColorEditor label={t("customColor")} showAlpha={false}/>
        </QuireColorPickerRoot>}
        <p className="qk-mind-editor__outline-note">{t("labelColorHelp")}</p>
      </div>
    </QuirePopoverContent>
  </QuirePopoverRoot>;
}
