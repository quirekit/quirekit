import { useEffect, useState } from "react";
import { QuireButton, QuireInput, useQuireKitLocale } from "@quirekit/ui-react";
import { useEditorTask } from "../surface/task";
import type { EditorTemplateGalleryProps, EditorTemplateEntry } from "./types";

/** @param props - Host catalog and selection policy. @returns Shared accessible template browser. */
export function EditorTemplateGallery<Entry extends EditorTemplateEntry>({ provider, onSelect, locale, label }: EditorTemplateGalleryProps<Entry>) {
  const language = useQuireKitLocale(), en = (locale ?? language).startsWith("en");
  const [query, search] = useState("");
  const [result, update] = useState<{ provider: typeof provider; entries: readonly Entry[]; failure?: string }>();
  const { run, busy, error } = useEditorTask(provider);
  useEffect(() => {
    const job = new AbortController();
    void provider.list(job.signal).then(entries => {
      if (!job.signal.aborted) update({ provider, entries });
    }).catch(reason => {
      if (!job.signal.aborted) update({ provider, entries: [], failure: String(reason) });
    });
    return () => job.abort();
  }, [provider]);
  const loaded = result?.provider === provider;
  const entries = loaded ? result.entries.filter(entry => (entry.name + " " + entry.description).toLowerCase().includes(query.toLowerCase())) : [];
  const failure = error || (loaded && result.failure);
  return <section aria-label={label} aria-busy={busy || !loaded}>
    <QuireInput type="search" value={query} onValueChange={search} aria-label={label} placeholder={en ? "Find templates" : "搜索模板"} />
    {failure && <div role="alert">{failure}</div>}
    {loaded && !failure && !entries.length && <p>{en ? "No templates" : "暂无模板"}</p>}
    <div className="qk-layout-cards">
      {entries.map(entry => <article key={entry.id + "/" + entry.revision}>
        {entry.previewUrl && <img loading="lazy" src={entry.previewUrl} alt="" className="qk-layout-bounded" />}
        <QuireButton disabled={busy || !!entry.availability && entry.availability !== "usable"}
          onClick={() => void run(signal => onSelect(entry, signal))}>{entry.name}</QuireButton>
        <p>{entry.description}</p>
      </article>)}
    </div>
  </section>;
}
