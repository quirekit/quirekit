import { useState } from "react";
import { QuireButton, QuireCard, QuireField, QuireInput, QuireSelect, QuireTypography } from "@quirekit/ui-react";
import { editorFontHubText, fontSourceFormats } from "@quirekit/editor-ui/controls";
import { useEditorTask } from "../surface/task";
import type { EditorFontFamily, EditorFontLibrary } from "./types";

/** @param props - Provider capabilities. @returns Explicit inspection and opt-in before a custom source is enabled. */
export function Connection<F extends EditorFontFamily>({ library, zh, children, add }: { add: () => void; library: EditorFontLibrary<F>; zh: boolean; children: React.ReactNode }) {
  const formats = fontSourceFormats(library, editorFontHubText.bind(null,zh));
  const text = editorFontHubText.bind(null,zh);
  return <section className="qk-font-hub__custom-sources">
    <div className="qk-font-hub__settings-footer">
      <QuireTypography variant="helper">{text("catalogHelp")}</QuireTypography>
      {!!formats.length && <QuireButton size="sm" variant="outline" data-font-source-add onClick={add}>{text("addFontSource")}</QuireButton>}
    </div>
    {children}
  </section>;
}

/** @param props - One opening owns its draft and all pending requests. @returns Source inspection and explicit enablement. */
export function ConnectionDraft<F extends EditorFontFamily>({ library, zh, close }: { library: EditorFontLibrary<F>; zh: boolean; close: () => void }) {
  const formats = fontSourceFormats(library, editorFontHubText.bind(null,zh));
  const [kind, choose] = useState(formats[0]?.value ?? "");
  const [url, change] = useState("");
  const [name, edit] = useState("");
  const [source, show] = useState<{ title: string; enable: () => void }>();
  const text = editorFontHubText.bind(null,zh);
  const task = useEditorTask(library);
  /** Invalidate inspected records on every draft change. */
  function invalidate(): void {
    show(undefined);
    task.clearError();
  }
  /** Read metadata without enabling or downloading the font. */
  function inspect(): void {
    invalidate();
    void task.run(async signal => {
      if (kind === "css") {
        const record = await library.inspectStylesheetSource?.(url.trim(),name.trim());
        if (!record) throw new Error(text("sourceUnavailable"));
        if (!signal.aborted) show({ title:record.name, enable:() => library.enableStylesheetSource?.(record) });
      } else {
        const record = await library.inspectCustomSource?.(url.trim());
        if (!record) throw new Error(text("sourceUnavailable"));
        const label = record.descriptor.name;
        if (!signal.aborted) show({ title:label.translations?.[zh ? "zh-CN" : "en"] ?? label.default, enable:() => library.enableCustomSource?.(record) });
      }
    });
  }
  return <form className="qk-font-hub__source-form" tabIndex={-1} aria-label={text("addFontSource")}
    onSubmit={event => { event.preventDefault(); if (source && !task.busy) void task.run(() => { source.enable(); close(); }); }}>
    <QuireTypography variant="control">{text("addFontSource")}</QuireTypography>
    <QuireTypography variant="helper">{text("sourceHelp")}</QuireTypography>
    <div className="qk-font-hub__source-settings">
      {formats.length > 1 && <QuireField label={text("sourceFormat")} width="100%">{({controlProps}) =>
        <QuireSelect {...controlProps} size="sm" label={text("sourceFormat")} disabled={task.busy} value={kind} width="100%"
          items={formats}
          onValueChange={value => { invalidate(); choose(value ?? "css"); }}/>}</QuireField>}
      {kind === "css" && <QuireField label={text("sourceName")} width="100%">{({controlProps}) =>
        <QuireInput {...controlProps} size="sm" placeholder={text("sourceExample")} maxLength={100} width="100%"
          disabled={task.busy} value={name} onValueChange={value => { edit(value); invalidate(); }}/>}</QuireField>}
      <QuireField label={text(kind === "css" ? "stylesheetUrl" : "descriptorUrl")} width="100%"
        description={text(kind === "css" ? "stylesheetAccess" : "fontDescriptorHelp")}>{({controlProps}) =>
        <QuireInput {...controlProps} size="sm" width="100%" clearable required placeholder={kind === "css" ? "http://localhost:8080/fonts.css" : "https://fonts.example.com/source.json"}
          disabled={task.busy} value={url} onValueChange={value => { change(value); invalidate(); }}/>}</QuireField>
      {source && <QuireCard variant="outline" density="compact" title={<QuireTypography variant="control">{source.title}</QuireTypography>} description={text("sourceValidated")}/>}
    </div>
    {task.error && <div role="alert">{text("sourceTestFailed")}：{task.error}</div>}
    <div className="qk-font-hub__form-actions">
      <QuireButton type="button" variant="text" onClick={close}>{text("cancel")}</QuireButton>
      <QuireButton type="button" size="sm" variant="outline" busy={task.busy} disabled={!url.trim()} onClick={inspect}>
        {text(task.busy ? "testingFontSource" : "testFontSource")}
      </QuireButton>
      <QuireButton type="submit" size="sm" color="primary" variant="solid" disabled={task.busy || !source}>{text("enableFontSource")}</QuireButton>
    </div>
  </form>;
}
