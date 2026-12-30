import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { bindClassicSidebarResize, bindOutlineScrollFollow, createClassicEditorOutlineOccurrences, navigateToOutlineHeading,
  preserveOutlineFocus, projectOutlineBranches, resolveBuiltinClassicEditorMessage as message, sortOutlineAnchors } from "@quirekit/classic-editor/shared";
import type { Editor } from "@quirekit/core-react";
import { QuireButton, QuireEmptyState, QuireIcon, QuireIconButton, QuireTreeView } from "@quirekit/ui-react";

/**
 * @param props - Owner and localized fallback.
 * @returns The current navigation tree with stable occurrence ids across edits.
 */
export function OutlineTree({editor, en, onJump}: {editor:Editor; en:boolean; onJump?:()=>void}) {
  const registry = useMemo(() => createClassicEditorOutlineOccurrences(editor.state.doc), [editor]);
  const locale = en ? "en" : "zh-CN";
  const untitled = message(locale, "untitledHeading");
  const [tree, setTree] = useState(() => registry.project({editor}, untitled));
  const [selected, setSelected] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(() => [...tree.defaultExpandedValue]);
  const branches = useRef(new Set(tree.defaultExpandedValue));
  const host = useRef<HTMLDivElement>(null);
  const anchors = useRef<ReturnType<typeof sortOutlineAnchors>>([]);
  const follow = useRef<ReturnType<typeof bindOutlineScrollFollow> | null>(null);
  useLayoutEffect(() => {
    anchors.current = sortOutlineAnchors(tree.positions);
    follow.current?.anchorsChanged();
    const previous = branches.current;
    const current = branches.current = new Set(tree.defaultExpandedValue);
    setExpanded(values => projectOutlineBranches(values, previous, current));
    setSelected(values => values.filter(id => tree.positions.has(id)));
  }, [tree]);
  useLayoutEffect(() => {
    const tracker = bindOutlineScrollFollow(() => editor, () => anchors.current,
      id => setSelected(values => values[0] === id ? values : [id]), () => !!host.current?.clientHeight);
    follow.current = tracker;
    return () => {
      follow.current = null;
      tracker.destroy();
    };
  }, [editor]);
  const active = selected[0];
  useLayoutEffect(() => {
    if (active) host.current?.querySelector(`[data-value="${CSS.escape(active)}"]`)?.scrollIntoView({block:"nearest"});
  }, [active]);
  useLayoutEffect(() => {
    // Cursor travel never reclassifies headings. Only map changes to the document.
    const update: typeof registry.applyBatch = event => {
      if (!event.transaction.docChanged && !event.appendedTransactions.some(tr => tr.docChanged)) return;
      registry.applyBatch(event);
      setTree(registry.project({editor}, untitled));
    };
    setTree(registry.project({editor}, untitled));
    editor.on("transaction", update);
    return () => { editor.off("transaction", update); };
  }, [editor, registry, untitled]);
  const label = message(locale, "outline");
  return <div ref={host} className="qk-classic-editor__outline-host" onPointerDown={preserveOutlineFocus}>
    {tree.nodes.length ? <QuireTreeView className="qk-classic-editor__outline" label={label} nodes={tree.nodes}
      expandedValue={expanded} onExpandedChange={event => setExpanded(event.expandedValue.filter(id => branches.current.has(id)))}
      selectionAppearance="text" selectedValue={selected} onNodeActivate={node => {
        const position = tree.positions.get(node.id);
        if (position === undefined || editor.isDestroyed) return;
        follow.current?.pauseForNavigation();
        setSelected([node.id]);
        onJump?.();
        navigateToOutlineHeading(editor, position);
      }}/> : <QuireEmptyState title={message(locale,"addHeadingsToOutline")} label={label} className="qk-classic-editor__outline-empty"/>}
  </div>;
}

/**
 * @param props - Live session and desktop pane controls.
 * @returns A navigation pane on wide workspaces. On phones the View tab opens the outline on demand.
 */
export function OutlinePane({editor, en, open, toggle, compact}: {
  editor:Editor; en:boolean; open:boolean; toggle:()=>void; compact?:boolean;
}) {
  const locale = en ? "en" : "zh-CN";
  const label = message(locale,"outline");
  if (!open) return compact ? null : <QuireIconButton className="qk-editor-workspace__reveal" variant="text" label={label} onClick={toggle}>
    <QuireIcon name="documentOutline"/>
  </QuireIconButton>;
  return <>
    {compact && <QuireButton variant="text" className="qk-classic-editor__mobile-panel-dismiss"
      aria-label={message(locale, "close")} onClick={toggle}/>}
    <aside aria-label={label} data-qk-classic-sidebar="left" className="qk-classic-editor__sidebar qk-classic-editor__sidebar--left">
      <section className="qk-classic-editor__sidebar-panel">
        <div className="qk-classic-editor__sidebar-panel-header">
          <h2>{label}</h2>
          <QuireIconButton variant="text" label={en ? "Collapse outline" : "收起大纲"} onClick={toggle}>
            <QuireIcon name="panelLeftClose"/>
          </QuireIconButton>
        </div>
        <OutlineTree editor={editor} en={en} {...compact && {onJump:toggle}}/>
      </section>
      {!compact && <OutlineResize en={en}/>}
    </aside>
  </>;
}

/** @param props - Workspace language. @returns Divider that sets the outline's width, remembered across visits. */
function OutlineResize({en}: {en:boolean}) {
  const grip = useRef<HTMLDivElement>(null);
  const [bounds, set] = useState({min:0, max:0, now:0, dragging:false});
  const locale = en ? "en" : "zh-CN";
  useEffect(() => {
    const root = grip.current?.closest<HTMLElement>(".qk-editor-workspace");
    if (!grip.current || !root) return;
    const aside = grip.current.parentElement;
    return bindClassicSidebarResize(grip.current, {root, notify:set, sidebar: () => aside});
  }, []);
  return <div ref={grip} className="qk-classic-editor__sidebar-resize" role="separator" tabIndex={0} aria-orientation="vertical"
    aria-label={message(locale,"resizeOutline")} title={message(locale,"resizeOutlineHint")}
    aria-valuemin={bounds.min} aria-valuemax={bounds.max} aria-valuenow={bounds.now} data-dragging={bounds.dragging || undefined}/>;
}
