import { useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { bindBlockObjectActivity, localizeBlockEntries, type RichContentSurface } from "@quirekit/block-editor/controls";
import { useQuireKitLocale } from "@quirekit/ui-react";
import { EditorUIAnchoredOverlay, EditorUIObjectToolbar } from "@quirekit/editor-ui-react";
import { useBlockCopy } from "../workspace/copy";
import type { BlockToolFrame } from "../toolbar/types";

/** @param props - Retained object, commands and portal owner. @returns One active toolbar without document subscriptions on hidden surfaces. */
export function ObjectTools({surface, frame, label, tools, execute, pinned = false}: {
  surface: RichContentSurface; frame: BlockToolFrame; label: string;
  tools: ComponentProps<typeof EditorUIObjectToolbar>["items"]; execute: (key: string) => void; pinned?: boolean;
}) {
  const t = useBlockCopy(), locale = useQuireKitLocale();
  const enabled = !!tools?.length;
  const active = useRef<ReturnType<typeof bindBlockObjectActivity> | null>(null);
  const [anchor, setAnchor] = useState<ComponentProps<typeof EditorUIAnchoredOverlay>["anchor"]>(null);
  useLayoutEffect(() => {
    const activity = bindBlockObjectActivity(surface, setAnchor, enabled, pinned);
    active.current = activity;
    return () => { activity.dispose(); active.current = null; };
  }, [surface]);
  useLayoutEffect(() => active.current?.configure(enabled, pinned), [enabled, pinned]);
  if (!anchor || !enabled) return null;
  return <EditorUIAnchoredOverlay show documentHost={frame.documentHost} viewport={frame.viewport} layer="chrome"
    resolveAnchor={active.current!.measure} onOpenChange={open => { if (!open) active.current?.hover(false); }}
    anchor={anchor} placement="top" label={t(label)}>
    <div data-block-object-tools="" onPointerEnter={() => active.current?.hover(true)} onPointerLeave={() => active.current?.hover(false)}
      onFocus={() => active.current?.focus(true)} onBlur={() => active.current?.focus(false)}>
      <EditorUIObjectToolbar label={t(label)} items={localizeBlockEntries(locale, tools)}
        onOpenChange={event => active.current?.popup(event.expanded)} onExecute={event => execute(event.value)}/>
    </div>
  </EditorUIAnchoredOverlay>;
}
