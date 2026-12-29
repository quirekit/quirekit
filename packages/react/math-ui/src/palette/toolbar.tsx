import type { MathEditor } from "@quirekit/math";
import { formulaCategoryIcons, formulaGroups, type MathUiText } from "@quirekit/math-ui/controls";
import {
  QuireIcon, QuirePopoverAnchor, QuirePopoverContent, QuirePopoverRoot, QuirePopoverTrigger,
  QuireToolbar, QuireToolbarAction, QuireToolbarDisclosure, QuireToolbarSeparator
} from "@quirekit/ui-react";
import { Palette } from "./gallery";

/** @param props - Formula history and active category. @returns Keyboard and pointer accessible mathematical commands. */
export function FormulaToolbar({ text, editor, focus, disabled, undo, redo, chooser, open }: {
  text: MathUiText; editor: MathEditor; focus: () => void; disabled: boolean; undo: boolean; redo: boolean;
  chooser: string | undefined; open: (category: string | undefined) => void;
}) {
  return <QuireToolbar label={text.messages.toolbar} variant="outlined" align="start" preserveFocus>
    {(["undo", "redo"] as const).map(key => <QuireToolbarAction key={key} label={text.messages[key]}
      disabled={!(key === "undo" ? undo : redo)} onActivate={() => { editor[key](); focus(); }}>
      <QuireIcon name={key} />
    </QuireToolbarAction>)}
    <QuireToolbarSeparator />
    {formulaGroups.map(category => {
      const active = chooser === category.value;
      const close = () => { open(undefined); focus(); };
      return <QuirePopoverRoot key={category.value} open={active} restoreFocus={false} placement="bottom-start"
        onOpenChange={next => { if (next) open(category.value); else if (active) close(); }}>
        <QuirePopoverAnchor><span className="qk-math-gallery__anchor">
          <QuirePopoverTrigger asChild>
            <QuireToolbarDisclosure expanded={active} onExpandedChange={value => open(value ? category.value : undefined)}
              toggleOnClick={false} popup="dialog" indicator={category.value !== "common"} disabled={disabled} label={text.name(category)}>
              <QuireIcon data={formulaCategoryIcons[category.value]} />
            </QuireToolbarDisclosure>
          </QuirePopoverTrigger>
        </span></QuirePopoverAnchor>
        <QuirePopoverContent width="min(480px, calc(100vw - 32px))" className="qk-math-gallery">
          {active && <Palette editor={editor} text={text} initialGroup={category.value} close={close} />}
        </QuirePopoverContent>
      </QuirePopoverRoot>;
    })}
  </QuireToolbar>;
}
