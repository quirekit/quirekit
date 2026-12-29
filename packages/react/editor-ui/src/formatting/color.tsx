import { editorColorIcon, focusEditorColorMenu, handleEditorColorMenuKey } from "@quirekit/editor-ui/controls";
import { useEffect, useRef, useState } from "react";
import { QuireColorPicker, QuireColorPalette, QuireColorEditor, QuireColorPickerRoot, QuireIcon,
  QuireToolbarColorPickerDisclosure, QuireToolbarSplitButton, QuireButton } from "@quirekit/ui-react";
import type { EditorColorMenuProps, EditorColorSplitProps, EditorColorButtonProps } from "./types";

/** @param props - Host-owned color transaction and optional toolbar slot. @returns Shared picker including its compact bottom sheet. */
export function EditorUIColorButton({ color, onPreview, onCommit, scope, disabled, onOpenChange, ...rest }: EditorColorButtonProps) {
  const overlay=scope?.item.overlayProps;
  return <QuireColorPicker {...overlay?.contentAttributes && {contentAttributes:overlay.contentAttributes}}
    {...rest} {...overlay?.portalTarget && {portalTarget:overlay.portalTarget}} value={color} disabled={!!disabled || !!scope?.disabled}
    {...scope && { open: scope.expanded }} onOpenChange={open => { scope?.setExpanded(open); onOpenChange?.(open); }} {...onPreview && { onValueChange: onPreview }}
    onCommit={onCommit} onReset={() => onCommit(null)} />;
}

/** @param props - Repeatable action and palette. @returns Repeat-last-color and disclosure controls. */
export function EditorUIColorSplitButton({ icon, actionLabel, actionTooltip, onAction, pressed, empty, accentColor, rootAttributes, triggerAttributes, disclosureLabel, ...picker }: EditorColorSplitProps) {
  const { scope, label, color } = picker;
  const disabled = !!picker.disabled || !!scope?.disabled;
  return <QuireToolbarSplitButton {...rootAttributes} label={scope?.item.label ?? (disclosureLabel ? label : actionLabel)} actionLabel={actionLabel}
    disclosureLabel={disclosureLabel ?? label} actionTooltip={actionTooltip} disabled={disabled} {...scope && {expanded:scope.expanded}} {...pressed !== undefined && {pressed}} popup="dialog" onAction={onAction}
    disclosure={<EditorUIColorButton showAlpha={false} {...picker} boundTrigger={
      <QuireToolbarColorPickerDisclosure {...scope?.item.attributes} className="qk-toolbar__split-disclosure"
        {...triggerAttributes} label={disclosureLabel ?? label} disabled={disabled}><QuireIcon name="chevronDown" /></QuireToolbarColorPickerDisclosure>
    }/>}>
    <QuireIcon name={icon} {...editorColorIcon(scope?.item, color, empty, accentColor)} />
  </QuireToolbarSplitButton>;
}

/** @param props - Color owned by an existing popup. @returns Palette and optional precise input without another overlay. */
export function EditorUIColorMenu(props: EditorColorMenuProps) {
  return <InlinePalette key={props.color} {...props} />;
}

/** @param props - Initial accepted color. @returns Local color draft until commit. */
function InlinePalette({ color, resetActive, resetLabel, applyLabel, showMore, disabled = false, colors, recentColors,
  onCommit, contentClass, actionsClass, formatContentAttributes }: EditorColorMenuProps) {
  const [draft, setDraft] = useState(color);
  const [more, setMore] = useState(false);
  const surface = useRef<HTMLDivElement>(null);
  const className = ["qk-layout-color-menu", contentClass].filter(Boolean).join(" ");
  useEffect(() => { focusEditorColorMenu(surface.current); }, []);
  return <div ref={surface} onKeyDown={handleEditorColorMenuKey}>
    <QuireColorPickerRoot value={draft} onValueChange={setDraft} inline open disabled={disabled}>
      {more ? <QuireColorEditor className={className} formatContentAttributes={formatContentAttributes} showBack
        showAlpha={false} onBack={() => setMore(false)} headerActions={
          <QuireButton className={actionsClass} variant="text" color="primary" disabled={disabled}
            onClick={() => onCommit(draft)}>{applyLabel}</QuireButton>
        }/> : <QuireColorPalette className={className} colors={colors} recentColors={recentColors} allowReset
        resetActive={resetActive} resetLabel={resetLabel} showMore={showMore} closeOnCommit={false}
        onCommit={onCommit} onReset={() => onCommit(null)} onMore={() => setMore(true)} />}
    </QuireColorPickerRoot>
  </div>;
}
