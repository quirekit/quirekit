import { useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@quirekit/core-react";
import { bindBlockSelectionTools, blockSelectionItems, createBlockRuleColor, type BlockRuleContext,
  type BlockSelectionAnchor, type BlockSelectionTarget, type BlockSelectionTools } from "@quirekit/block-editor/controls";
import { EditorUIAnchoredOverlay, EditorUIColorSplitButton, EditorUIObjectToolbar } from "@quirekit/editor-ui-react";
import { useQuireKitLocale, type QuireKitToolbarRendererScope } from "@quirekit/ui-react";
import type { BlockToolFrame } from "../toolbar/types";
import { useBlockCopy } from "../workspace/copy";

/** @param props - Selected divider and current toolbar popup. @returns Repeat and color selection controls. */
function RuleColor({scope}: {scope: QuireKitToolbarRendererScope}) {
  const t = useBlockCopy();
  const {editor,target} = scope.context as BlockRuleContext;
  const session = useMemo(() => createBlockRuleColor(editor), [editor]);
  const color = target.node.attrs.color as string;
  const [draft, setDraft] = useState(color);
  const [recent, setRecent] = useState<readonly string[]>([]);
  const source = useRef(target);
  useLayoutEffect(() => { source.current = target; }, [target]);
  useLayoutEffect(() => {
    if (scope.expanded) setDraft(session.begin(source.current));
  }, [session, scope.expanded]);
  useLayoutEffect(() => { if (!scope.expanded) setDraft(color); }, [color,scope.expanded]);
  const commit = (value: string | null) => setRecent(session.commit(value));
  return <EditorUIColorSplitButton scope={scope} actionLabel={t("分隔线颜色")} label={t("分隔线颜色选项")}
    color={draft} icon="textColor" recentColors={recent} resetActive={color === session.defaultColor}
    resetLabel={t("默认颜色")} onPreview={setDraft} onCommit={commit}
    onAction={() => { session.begin(target); commit(draft); }}/>;
}

const renderers = { color:RuleColor };

/** @param props - Currently mounted scrollport and editor. @returns One contextual divider or footnote menu. */
export function BlockSelectionToolbar({editor,frame,compact}: {editor: Editor; frame: BlockToolFrame; compact: boolean}) {
  const t = useBlockCopy(), locale = useQuireKitLocale();
  const tools = useRef<BlockSelectionTools | null>(null);
  const [target,setTarget] = useState<BlockSelectionTarget | null>(null);
  const [anchor,setAnchor] = useState<BlockSelectionAnchor | null>(null);
  useLayoutEffect(() => {
    const controls = bindBlockSelectionTools(editor, setTarget, setAnchor);
    tools.current = controls;
    return () => { controls.destroy(); tools.current = null; };
  }, [editor]);
  const items = useMemo(() => target ? blockSelectionItems(target,locale) : [], [target,locale]);
  if (!target || !anchor) return null;
  const rule = target.node.type.name === "horizontalRule";
  const label = t(rule ? "分隔线快捷工具" : "脚注快捷工具");
  return <EditorUIAnchoredOverlay show label={label} layer="chrome" anchor={anchor} placement={rule ? "top-start" : "top"}
    documentHost={frame.documentHost} viewport={frame.viewport} resolveAnchor={() => tools.current?.measure() ?? null}
    onOpenChange={open => { if (!open) setAnchor(null); }}>
    <EditorUIObjectToolbar key={target.pos} label={label} items={items} renderers={renderers} context={{editor,target}}
      overflow="scroll" mode={compact ? "mobile" : "desktop"} popupPresentation={compact ? "bottom" : "anchored"}
      onExecute={event => tools.current?.execute(event.value)} onOpenChange={event => { if (event.expanded) tools.current?.opened(); }}/>
  </EditorUIAnchoredOverlay>;
}
