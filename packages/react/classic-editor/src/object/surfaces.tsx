import { navigateClassicObjectMenu } from "@quirekit/classic-editor/shared";
import { QuireButton, QuireIcon, QuireTooltipContent, QuireTooltipRoot, QuireTooltipTrigger } from "@quirekit/ui-react";
import { classicEditorIconRegistry, resolveClassicEditorIconData } from "@quirekit/classic-editor/icons";
import { EditorUIColorMenu, useEditorTask } from "@quirekit/editor-ui-react";
import type { ClassicAction, ClassicEditorIconProps, ClassicLabel, ClassicObjectColorProps, ClassicObjectMenuProps, ClassicObjectProps } from "./types";

/** @param props - Trusted name and optional accent. @returns Registered artwork. */
export function ClassicEditorSvgIcon({name, accentColor, empty}: ClassicEditorIconProps) {
  const data = resolveClassicEditorIconData(name);
  return <span aria-hidden="true" data-icon={name} data-icon-fallback={!classicEditorIconRegistry.has(name) || undefined}>
    <QuireIcon {...data && {data}} {...accentColor && {accentColor}} empty={!!empty}/>
  </span>;
}

/** @param props - Surface and retained object. @param target - Identity that invalidates late completions. @returns Policy, locale and command handlers. */
function useActions<A extends ClassicAction>(props: ClassicObjectProps<A>, target: unknown) {
  const {controller, source = "contextual-popup"} = props;
  const {busy, run, error} = useEditorTask(target);
  const zh = controller.context.locale.startsWith("zh");
  const text = (label: ClassicLabel) => typeof label === "string" ? label : label[zh ? "zh-CN" : "en"];
  const state = (action: A) => controller.resolveActionState(action, source);
  const execute = (action: A, value?: string | null) => run(async signal => {
    if (!state(action)?.canExecute) return;
    const handled = await controller.execute(action, source, value === undefined ? undefined : {value});
    if (!signal.aborted) props.onExecuted?.(handled);
  });
  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape" && props.onRequestClose && !event.nativeEvent.isComposing && !event.defaultPrevented) {
      event.preventDefault();
      event.stopPropagation();
      props.onRequestClose();
    }
  };
  return {busy, execute, state, text, zh, onKeyDown, error};
}

/** @param props - Exact object and retained color action. @returns Inline palette for its current state. */
export function ClassicEditorObjectColorSurface<A extends ClassicAction>(props: ClassicObjectColorProps<A>) {
  const {control, action, open} = props;
  const {busy, execute, state, zh, onKeyDown, text, error} = useActions(props, open ? action : null);
  if (!open) return null;
  return <div role="group" aria-label={text(action.label)} onKeyDown={onKeyDown}>
    <EditorUIColorMenu color={control.value ?? "#000000"} resetActive={control.value === null && !control.mixed}
      resetLabel={zh ? "无填充" : "No fill"} applyLabel={zh ? "应用" : "Apply"} showMore
      disabled={busy || !state(action)?.canExecute} onCommit={value => void execute(action, value)}/>
    {error && <div role="alert">{error}</div>}
  </div>;
}

/** @param props - Grouped direct action definitions. @returns Keyboard accessible object choices. */
export function ClassicEditorObjectMenuSurface<A extends ClassicAction>(props: ClassicObjectMenuProps<A>) {
  const {control} = props;
  const {busy, state, text, execute, onKeyDown, error} = useActions(props, control);
  return <div className="qk-object-picker__groups" data-object-picker={control.id} onKeyDown={event => {
    onKeyDown(event);
    navigateClassicObjectMenu(event.currentTarget, event.nativeEvent);
    if (event.nativeEvent.defaultPrevented) event.stopPropagation();
  }}>
    {control.groups.map(group => <section key={group.id} className="qk-object-picker__group" data-object-picker-group={group.id}>
      {group.label && <h3>{text(group.label)}</h3>}
      <div className="qk-object-picker__grid" style={{gridTemplateColumns: "repeat(" + Math.min(group.items.length, 4) + ", 32px)"}}>
        {group.items.map(({action}) => {
          const current = state(action);
          const disabled = busy || !current?.canExecute;
          const label = text(action.label);
          return <QuireTooltipRoot key={action.id} openDelay={320} placement="bottom">
            <QuireTooltipTrigger asChild>
              <span className="qk-classic-editor__tooltip-trigger">
                <QuireButton variant="ghost" size="sm" type="button" className="qk-object-picker__item"
                  data-object-menu-item={action.id} role={current?.active === undefined ? "menuitem" : "menuitemradio"}
                  disabled={disabled} aria-disabled={disabled} aria-checked={current?.active} aria-label={label}
                  onPointerDown={event => event.preventDefault()} onClick={() => void execute(action)}>
                  {action.icon && <ClassicEditorSvgIcon name={action.icon}/>}
                  <span className={action.icon ? "qk-classic-editor__sr-only" : undefined}>{label}</span>
                </QuireButton>
              </span>
            </QuireTooltipTrigger>
            <QuireTooltipContent content={label} showArrow={false}/>
          </QuireTooltipRoot>;
        })}
      </div>
    </section>)}
    {error && <div role="alert">{error}</div>}
  </div>;
}
