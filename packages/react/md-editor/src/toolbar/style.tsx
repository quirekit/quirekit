import { useRef, useState } from "react";
import { commitMdHeading, editorInput, mdHeadingItems, type MdToolbarContext } from "@quirekit/md-editor/controls";
import { QuireChoicePicker, QuireSelect, QuireToolbarField, QuireToolbarSelector, type QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";

/** @param props - Product heading entry. @returns The same field and guarded selection for both adaptive layouts. */
export function Style({ scope }: { scope: QuireKitToolbarRendererScope }) {
  const { mobile } = useMdControls();
  const [narrow, setNarrow] = useState(mobile), committed = useRef(false);
  const [open, setOpen] = useState(false);
  if (!scope.expanded && !open && narrow !== mobile) setNarrow(mobile);
  const { item, disabled, expanded, setExpanded } = scope;
  const items = mdHeadingItems(item);
  return <QuireToolbarField width="140px" label={item.label} tooltip={false} disabled={disabled} expanded={expanded}>
    {({size}) => narrow ? <QuireChoicePicker title={item.label} disabled={disabled} items={items} value={[String(item.payload)]}
      presentation="bottom" open={expanded} onOpenChange={setExpanded}
      onVisibilityChange={next => { setOpen(next); if (next) committed.current = false; }}
      submit={request => { commitMdHeading(scope,request); committed.current = true; }}
      finalFocusEl={() => committed.current ? editorInput((scope.context as MdToolbarContext).editor) : null}
      trigger={state => <QuireToolbarSelector label={item.label} text={item.text ?? ""} disabled={state.disabled} expanded={state.open}
        toggleOnClick={false} popup="dialog" className="w-full" onExpandedChange={setExpanded}/>}/>
      : <QuireSelect toolbarItem width="100%" size={size} contentWidth="160px" label={item.label} disabled={disabled}
        items={items} value={String(item.payload)} open={expanded} onOpenChange={setExpanded}
        onValueChange={value => { if (value !== undefined) scope.execute(value); }}/>}
  </QuireToolbarField>;
}
