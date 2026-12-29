import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { QuireIcon, QuireIconButton } from "@quirekit/ui-react";
import { mdPanelActions, mdPanelButtons, type MdEditorPanelContext, type MdEditorPanelLayout, type MdEditorLocale } from "@quirekit/md-editor/controls";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdEditorProps, MdReactPanel } from "../types";

/** @param props - One retained panel and its document navigation. @returns Native panel, mounted at first open only. */
function Panel({ editor, panel, locale, active, layout, select, setLayout }: {
  editor: MsfeEditor; panel: MdReactPanel; locale: MdEditorLocale; active: boolean; layout: MdEditorPanelLayout;
  select: (value?: string) => void; setLayout: (value: MdEditorPanelLayout) => void;
}) {
  const open = useRef(active);
  useLayoutEffect(() => {
    open.current = active;
    return () => { open.current = false; };
  }, [active]);
  const context = useMemo<MdEditorPanelContext>(() => ({
    editor, ownerDocument: editor.element.ownerDocument, locale, layout,
    ...mdPanelActions(editor, panel, () => open.current, () => select(), setLayout),
  }), [editor, locale, layout, panel, select, setLayout]);
  return <section hidden={!active} className="md-editor__panel" aria-label={panel.label[locale]} data-panel={panel.id}>{panel.render(context)}</section>;
}

/** @param panels - Installed native presenters. @param editor - Committed source owner. @param locale - Display language.
 * @param generation - Mount identity of the current document.
 * @returns Mounted panels and their toolbar controls. */
export function usePanels(panels: MdEditorProps["panels"], editor: MsfeEditor | undefined, locale: MdEditorLocale, generation: number) {
  const [active, select] = useState(panels?.find(item => item.defaultOpen)?.id);
  const [seen, remember] = useState(() => new Set(active ? [active] : []));
  const [layout, setLayout] = useState<MdEditorPanelLayout>("side");
  const ordered = mdPanelButtons(panels);
  /** Release retained content only when the editor replaces its document. */
  function reset(): void {
    remember(new Set(active ? [active] : []));
    setLayout("side");
  }
  return { active, reset, layout: active && layout !== "side" ? layout : undefined,
    toggles: editor && ordered.length ? <div className="md-editor__panel-toggles">{ordered.map(panel =>
      <QuireIconButton key={panel.id} label={panel.label[locale]} title={panel.label[locale]} size="sm"
        aria-expanded={panel.id === active} aria-pressed={panel.id === active} variant={panel.id === active ? "soft" : "ghost"}
        onMouseDown={event => event.preventDefault()} onClick={() => {
          remember(old => new Set(old).add(panel.id)); setLayout("side"); select(active === panel.id ? undefined : panel.id);
        }}><QuireIcon name={panel.icon} size={16} /></QuireIconButton>)}</div> : null,
    surface: editor && panels?.map(panel => seen.has(panel.id) &&
      <Panel key={`${generation}:${panel.id}`} editor={editor} panel={panel} locale={locale} active={panel.id === active}
        layout={panel.id === active ? layout : "side"} select={select} setLayout={setLayout} />) };
}
