import { useState } from "react";
import { QuireButton, QuireDialogRoot, QuireDialogContent, QuireInput, QuireTimeline, useQuireKitLocale } from "@quirekit/ui-react";
import { useEditorTask } from "../surface/task";
import { useEditorVersionPages } from "./pages";
import type { EditorVersionsProps } from "./types";

/** @param props - Store and version commands. @returns Named saves, preview and explicit restoration. */
export function EditorVersionList({ versions, documentId, locale, save, restore }: EditorVersionsProps) {
  const inherited = useQuireKitLocale(), en = (locale ?? inherited).startsWith("en");
  const { pages, state:page } = useEditorVersionPages(versions,documentId);
  const { busy:taskBusy, error, run } = useEditorTask(pages);
  const busy = taskBusy || page.saving;
  const [owner, setOwner] = useState(pages);
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof versions.read>>>(null);
  const [name, setName] = useState("");
  if (owner !== pages) { setOwner(pages); setPreview(null); setName(""); }
  /** @param id - Requested version on this document. */
  function open(id: string): void {
    void run(async signal => {
      const found = await versions.read(id);
      if (!found || found.record.id !== id || found.record.documentId !== documentId) {
        throw new Error(en ? "Version unavailable" : "该版本不可用");
      }
      if (!signal.aborted) setPreview(found);
    });
  }
  /** Apply only through the editor command. */
  function apply(): void {
    if (!restore || !preview || preview.record.documentId !== documentId) return;
    void run(async signal => {
      const result = await restore(preview.record.id);
      if (!result.ok) throw new Error(en ? "Could not restore this version" : "无法恢复此版本");
      if (!signal.aborted) { setPreview(null); void pages.load(true); }
    });
  }
  return <section aria-busy={busy || page.loading}>
    {save && <form onSubmit={event => {
      event.preventDefault();
      if (!name.trim()) return;
      void pages.save(() => save(name.trim())).then(ok => { if (ok) setName(""); });
    }}>
      <QuireInput aria-label={en ? "Version name" : "版本名"} value={name} onValueChange={setName} disabled={busy} />
      <QuireButton type="submit" disabled={!name.trim() || busy || page.loading}>{en ? "Save version" : "保存版本"}</QuireButton>
    </form>}
    {page.saveFailed && <div role="alert">{en ? "Could not save the version." : "版本保存失败。"}</div>}
    {error && !preview && <div role="alert">{error}</div>}
    <QuireTimeline label={en ? "Versions" : "版本"} density="compact" items={page.items.map(record => ({
      key: record.id, title: record.name ?? record.trigger, time: new Date(record.createdAt).toLocaleString(en ? "en" : "zh-CN")
    }))} renderTitle={({ item }) => <QuireButton disabled={busy} variant="text" onClick={() => open(item.key)}>{item.title}</QuireButton>} />
    {page.failed && <div role="alert">{en ? "Could not load versions." : "版本加载失败。"}</div>}
    {(page.failed || page.cursor) && <QuireButton disabled={page.loading} onClick={() => void pages.load(!page.cursor)}>
      {page.failed ? en ? "Retry" : "重试" : en ? "Load more" : "加载更多"}
    </QuireButton>}
    {preview && <QuireDialogRoot open onOpenChange={value => { if (!value && !busy) setPreview(null); }}>
      <QuireDialogContent title={preview.record.name ?? (en ? "Preview version" : "预览版本")} errorText={error} busy={busy}
        footer={restore && <QuireButton disabled={busy} onClick={apply}>{en ? "Restore this version" : "恢复此版本"}</QuireButton>}>
        <pre className="qk-layout-prewrap">{preview.content.value}</pre>
      </QuireDialogContent>
    </QuireDialogRoot>}
  </section>;
}
