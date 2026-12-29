import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { QuireIcon, QuireIconButton, QuirePopoverRoot, QuirePopoverContent, QuirePopoverTrigger, QuireTreeView, QuireEmptyState } from "@quirekit/ui-react";
import { buildMdOutlineTree, keepOutlineActiveVisible, keepOutlineEditorFocus, nextExpandedBranches, type outlinePresentation, trackMdOutline, outlineReadingLine, type MdOutlineEntry } from "@quirekit/md-editor/controls";
import { useMdControls } from "../controls/context";

/** @param props - Outline placement and current chrome. @returns A collapsible heading tree, or an anchored outline picker. */
export function Outline({ root, toolbar, presentation, collapse }: {
  root: RefObject<HTMLElement | null>; toolbar: RefObject<HTMLElement | null>; presentation: ReturnType<typeof outlinePresentation>; collapse: (value: boolean) => void;
}) {
  const {pinnable, placement, closeIcon} = presentation, pinned = presentation.mode === "side";
  const { editor, text } = useMdControls();
  const [open, setOpen] = useState(false), [active, setActive] = useState<string>();
  const [entries, setEntries] = useState<readonly MdOutlineEntry[]>([]);
  const known = useRef<readonly string[]>([]), [expanded, setExpanded] = useState<string[]>([]);
  const tracking = useRef<ReturnType<typeof trackMdOutline> | undefined>(undefined), scroller = useRef<HTMLDivElement>(null);
  const presented = pinned || !pinnable && open;
  const tree = useMemo(() => buildMdOutlineTree(entries), [entries]);
  useEffect(() => {
    if (!editor || !presented) return;
    const tracker = trackMdOutline(editor, text.untitledHeading, () => outlineReadingLine(root.current, toolbar.current),
      (value, id) => { setEntries(value); setActive(id); });
    tracking.current = tracker;
    return () => { tracker.dispose(); tracking.current = undefined; };
  }, [editor, presented, text.untitledHeading, root, toolbar]);
  useLayoutEffect(() => {
    if (!presented) { known.current = []; return; }
    const previous = known.current;
    known.current = tree.branches;
    setExpanded(current => nextExpandedBranches(previous,current,tree.branches));
  }, [tree.branches, presented]);
  useLayoutEffect(() => { keepOutlineActiveVisible(scroller.current, active); }, [active]);

  const panel = <div ref={scroller} className={pinned ? "md-outline" : "md-outline md-editor__outline-popover"}>
    {tree.nodes.length ? <QuireTreeView label={text.outline} nodes={tree.nodes}
      className="md-outline__tree" expandedValue={expanded}
      onPointerDown={keepOutlineEditorFocus}
      onExpandedChange={details => setExpanded([...details.expandedValue])}
      selectedValue={active ? [active] : []} selectionAppearance="text"
      onNodeActivate={node => { tracking.current?.navigate(node.id); setOpen(false); }} />
      : <QuireEmptyState title={text.emptyOutline} label={text.outline} headingLevel={3} size="sm" scene="data" />}
  </div>;
  return <aside className="md-editor__outline" aria-label={text.outline}>
    <div className="md-editor__outline-sticky">
      {pinned ? <>
        <div className="md-editor__outline-title qk-layout-caption">
          <span aria-hidden>{text.outline}</span>
          <QuireIconButton label={text.collapseOutline} size="sm" variant="ghost" onClick={() => collapse(true)}>
            <QuireIcon name={closeIcon} size={16} />
          </QuireIconButton>
        </div>
        {panel}
      </> : pinnable ? <QuireIconButton label={text.expandOutline} size="sm" variant="ghost" onClick={() => collapse(false)}>
        <QuireIcon name="documentOutline" size={16} />
      </QuireIconButton> : <QuirePopoverRoot placement={placement} open={open} onOpenChange={setOpen} restoreFocus={false}>
        <QuirePopoverTrigger asChild><QuireIconButton label={text.outline} aria-expanded={open} size="sm" variant="ghost">
          <QuireIcon name="documentOutline" size={16} />
        </QuireIconButton></QuirePopoverTrigger>
        {open && <QuirePopoverContent width="min(280px, calc(100vw - 32px))" padding="none" showArrow={false} aria-label={text.outline}>{panel}</QuirePopoverContent>}
      </QuirePopoverRoot>}
    </div>
  </aside>;
}
