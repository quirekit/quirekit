import { QuireButton, QuireChoicePicker, QuireIcon, QuireIconButton, QuireSegmented, QuireSwitch, QuireTaskPanel } from "@quirekit/ui-react";
import { documentPropertiesEnabled, setDocumentPropertiesEnabled } from "@quirekit/msfe-markdown-extras";
import { useMsfeState } from "@quirekit/msfe-react";
import { mdViewControls } from "@quirekit/md-editor";
import { useMdControls } from "../controls/context";
import type { MdEditorView } from "../types";
import type { ReactNode } from "react";

/** @param props - Optional desktop view picker and retained source surface.
 * @returns Workspace chrome kept outside the document's keyboard and scrolling boundaries. */
export function WorkspaceHost({ modes, children, label }: { modes: ReactNode; children: ReactNode; label: string }) {
  const { fixed, mobile, locale } = useMdControls();
  // Switching layouts must retain the mount node borrowed by the source editor.
  return <section className={fixed ? "md-editor-host qk-layout-column qk-layout-fill qk-layout-clip" : "md-editor-host"} lang={locale} aria-label={label}>
    {!mobile && modes}
    <div className={fixed ? "qk-layout-grow qk-layout-scroll qk-scrollbars" : undefined}>{children}</div>
  </section>;
}

/** @param props - Controlled projection and permissions. @returns A desktop switcher or compact touch tasks. */
export function Modes({ compact, toolbar, view, select, locked, setLocked, properties, settings: extras }: {
  compact: boolean; toolbar: boolean; view: MdEditorView; select: (next: MdEditorView) => void;
  locked: boolean; setLocked: ((value: boolean) => void) | undefined; properties: boolean; settings?: import("react").ReactNode;
}) {
  const { locale, editor } = useMdControls();
  const enabled = useMsfeState(properties ? editor : null, { select: documentPropertiesEnabled });
  const { label, settings, items, readOnly, properties: propertiesLabel } = mdViewControls[locale];
  /** @param value - An acknowledged projection, shared with keyboard switching. */
  function choose(value: string | null | undefined): void {
    const item = items.find(item => item.value === value);
    if (item) select(item.value);
  }
  const switches = <>
    <QuireSwitch size="sm" checked={locked} disabled={!setLocked || view === "reading"} label={readOnly}
      onCheckedChange={next => setLocked?.(next === true)} />
    {properties && <QuireSwitch size="sm" checked={!!enabled} label={propertiesLabel}
      onCheckedChange={next => { if (editor) setDocumentPropertiesEnabled(editor, next === true); }} />}
  </>;
  return compact ? <div className={toolbar ? "md-editor__compact-actions" : "qk-layout-spread qk-layout-inset"}>
    <QuireChoicePicker title={label} value={[view]} items={items} presentation="bottom"
      onValueChange={values => choose(values[0])}
      trigger={<QuireButton variant="ghost" size="sm" aria-label={label} trailing={<QuireIcon name="chevronDown" />}>
        {items.find(item => item.value === view)?.label}
      </QuireButton>} />
    <QuireTaskPanel title={settings} presentation="bottom" trigger={<QuireIconButton size="sm" label={settings}>
      <QuireIcon name="slidersHorizontal" />
    </QuireIconButton>}><div className="md-editor__settings">{switches}{extras}</div></QuireTaskPanel>
  </div> : <>
    <div className="md-editor__modes" onMouseDown={event => event.preventDefault()}>
      <QuireSegmented size="sm" value={view} items={items} label={label} onValueChange={choose} />
      {switches}
    </div>
    {extras && <div className="md-editor__extras">{extras}</div>}
  </>;
}
