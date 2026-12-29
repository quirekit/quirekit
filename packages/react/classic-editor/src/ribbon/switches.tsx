import { useEffect, useId, useMemo, useRef, useState } from "react";
import { QuireIcon, QuireIconButton, QuireMenu, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger, type QuireKitTheme } from "@quirekit/ui-react";
import { classicAppearance, classicSwitch, watchClassicAppearance } from "@quirekit/classic-editor/shared";
import type { RibbonProps } from "./types";

/**
 * @param source - Theme chosen by the host.
 * @returns A per-workspace choice that also observes the system color scheme.
 */
export function useAppearance(source: QuireKitTheme) {
  const [owner, setOwner] = useState<Window | null>(null);
  const [selection, setSelection] = useState<{choice:string;dark:boolean}>();
  const session = useRef<ReturnType<typeof watchClassicAppearance> | undefined>(undefined);
  useEffect(() => {
    if (!owner) return;
    session.current = watchClassicAppearance(owner, source.scheme, (choice, dark) => setSelection({choice,dark}));
    return () => { session.current?.dispose(); session.current = undefined; };
  }, [owner, source.scheme]);
  const preference = selection?.choice ?? source.scheme;
  const theme = useMemo(() => classicAppearance(source, preference, !!selection?.dark), [source, preference, selection?.dark]);
  return { theme, preference, setOwner, selectTheme:(choice:string) => session.current?.select(choice) };
}

/** @param props - Active preference with its single-choice action. @returns Anchored shared menu and tooltip. */
function Switch({control, select}: {control:ReturnType<typeof classicSwitch>; select:(value:string) => void}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <QuireTooltipRoot triggerId={`menu:${id}:trigger`} disabled={open} openDelay={420} placement="bottom">
    <QuireMenu id={id} ariaLabel={control.label} items={control.items} open={open} onOpenChange={setOpen}
      data-classic-switch={control.id} minWidth={128} placement="bottom-end"
      onSelect={value => { setOpen(false); select(value); }} trigger={
        <QuireTooltipTrigger asChild>
          <QuireIconButton className={`qk-classic-editor__${control.id}-select`} label={control.title} variant="ghost" size="sm">
            <QuireIcon name={control.icon} size={16}/>
          </QuireIconButton>
        </QuireTooltipTrigger>
      }/>
    <QuireTooltipContent content={control.title}/>
  </QuireTooltipRoot>;
}

/** @param props - Session-owned settings. @returns Appearance, renderer and interface language in product order. */
export function ProductSwitches({preference, selectTheme, setOwner, en, backend, switchView, selectLocale, editor}: RibbonProps) {
  const locale = en ? "en" : "zh-CN";
  useEffect(() => {
    setOwner(editor.view.dom.ownerDocument.defaultView);
    return () => setOwner(null);
  }, [editor, setOwner]);
  return <div className="qk-classic-editor__product-switches">
    <Switch control={classicSwitch("theme", preference, locale)} select={selectTheme}/>
    {switchView && <Switch control={classicSwitch("backend", backend, locale)} select={choice => {
      if (choice !== backend && (choice === "canvas" || choice === "svg")) switchView(choice);
    }}/>}
    <Switch control={classicSwitch("locale", locale, locale)} select={choice => {
      if (choice !== locale && (choice === "en" || choice === "zh-CN")) selectLocale(choice);
    }}/>
  </div>;
}
