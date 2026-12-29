import { editorFontHubText, editorFontCategory, fontFamilyState } from "@quirekit/editor-ui/controls";
import { useId, useRef, useState } from "react";
import { QuireButton, QuirePopconfirm, QuireTypography } from "@quirekit/ui-react";
import { useEditorTask } from "../surface/task";
import { sourceLabel } from "./sources";
import type { EditorFontFamily, EditorFontHubProps } from "./types";

/** @param props - One source-scoped row. @returns Family attribution, specimen and actions. */
export function FontRow<F extends EditorFontFamily>({ font, hub, zh, managed, mounted, addingAll, installed, available, download, size, sample }: {
  font: F; hub: EditorFontHubProps<F>; zh: boolean; managed: boolean; mounted: boolean; addingAll: boolean;
  installed: boolean; available: boolean; download: boolean; size: string; sample: string;
}) {
  const { library, describeFamily, onSelect, onOpenChange } = hub;
  const row = useRef<HTMLElement>(null);
  const previewId = useId();
  const preview = useEditorTask(library);
  const task = useEditorTask(library);
  const [ready, setReady] = useState(false);
  const [visible, show] = useState(false);
  const source = library.sources.find(item => item.id === font.sourceId);
  const metadata = describeFamily?.(font);
  const name = font.displayName || font.family;
  const text = editorFontHubText.bind(null, zh);
  const category = editorFontCategory(font.category, zh ? "zh-CN" : "en");
  /** Applies an authorized family without changing the canonical family on locale switch. */
  function select(): void {
    onSelect?.(font);
    library.rememberRecentFamily(font.family);
    onOpenChange(false);
  }
  /** @param apply - Apply the chosen family after its preview has loaded. */
  function load(apply = false): void {
    if (ready) {
      if (apply) select();
      else show(true);
      return;
    }
    void preview.run(async signal => {
      await library.previewFamily(font);
      if (signal.aborted) return;
      setReady(true);
      show(true);
      if (apply) select();
    });
  }
  /** Focus the surviving search control after the confirmed removal unmounts its trigger. */
  async function remove(): Promise<void> {
    const search = row.current?.closest(".qk-font-hub__panel")?.querySelector<HTMLElement>(".qk-font-hub__search input");
    await library.removeFamily(font);
    if (search?.isConnected) search.focus({preventScroll:true});
  }
  return <article ref={row} className="qk-font-hub__font-card" data-family-state={fontFamilyState(task.busy,mounted,installed)}>
    <div className="qk-font-hub__font-copy">
      <QuireTypography variant="control">{name}</QuireTypography>
      <div className="qk-font-hub__font-meta qk-layout-caption">
        <span>{category || font.sourceLabel || (source && sourceLabel(source.label, zh))}</span>
        {metadata?.scripts.map(script => <span key={script}>{script}</span>)}
        {name !== font.family && <span className="qk-font-hub__font-identity" title={font.family}>{font.family}</span>}
        {font.license?.url && /^https?:/iu.test(font.license.url) ? <a href={font.license.url} target="_blank" rel="noreferrer"
          title={font.license.name}>{text("licenseInformation")}</a> : font.license?.name}
      </div>
    </div>
    <div className="qk-font-hub__row-actions">
      <QuireButton busy={preview.busy} aria-expanded={visible} aria-controls={previewId} disabled={task.busy} size="sm" variant="ghost" onClick={() => visible ? show(false) : load()}>
        {text(visible ? "collapseFontPreview" : "previewFont")}
      </QuireButton>
      {managed ? <QuirePopconfirm placement="left-start" finalFocusEl={() => row.current?.querySelector("[data-font-remove]") ?? null} title={text("confirmRemoveFont")} description={text("fontRemoveNotice")}
        danger confirmLabel={text("removeFont")} confirmAction={remove} disabled={preview.busy}>
        <QuireButton data-font-remove size="sm" variant="ghost" color="danger">{text("removeFont")}</QuireButton>
      </QuirePopconfirm> : source && <QuireButton busy={task.busy} disabled={addingAll || available || preview.busy} variant="outline" size="sm"
        onClick={() => void task.run(() => library.importFamily(font, download))}>
        {task.busy ? text("importingFont") : available ? "✓ " + text(installed && !mounted ? "imported" : "available") : text("importFont")}
      </QuireButton>}
      {onSelect && <QuireButton disabled={task.busy || preview.busy} size="sm" onClick={() => source && !visible ? load(true) : select()}>
        {zh ? "使用" : "Use"}
      </QuireButton>}
    </div>
    {(task.error || preview.error) && <span role="alert">{task.error || preview.error}</span>}
    {visible && <div id={previewId} className="qk-font-hub__font-specimen" style={{ fontFamily: metadata?.cssFamily ?? font.family, fontSize: Number(size) }}>
      {sample.trim() || metadata?.sample || (zh ? "轻书文档 Aa 0123" : "QuireKit Aa 0123")}
    </div>}
  </article>;
}
