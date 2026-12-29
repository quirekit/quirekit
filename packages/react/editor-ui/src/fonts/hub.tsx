import { useEffect, useReducer, useState } from "react";
import { QuireButton, QuireCheckbox, QuireIcon, QuireInput, QuirePagination, QuireSelect, useQuireKitLocale } from "@quirekit/ui-react";
import { editorFontHubSurface, editorFontHubNavigation, editorFontHubText, editorFontPreviewSizes, editorFontKey } from "@quirekit/editor-ui/controls";
import { EditorToolDialog } from "../overlays/dialogs";
import { useEditorTask } from "../surface/task";
import { EditorFontResults } from "./results";
import { EditorFontHubTabs } from "./tabs";
import { Sources, sourceLabel } from "./sources";
import { FontRow } from "./row";
import { useFontCatalog } from "./catalog";
import type { EditorFontFamily, EditorFontHubProps } from "./types";

/** @param props - Current catalog. @returns Library scoped to the opening attempt. */
export function EditorFontHub<F extends EditorFontFamily>(props: EditorFontHubProps<F>) {
  return props.open ? <Catalog {...props}/> : null;
}

/** @param props - Open font session. @returns Bounded search, owned previews and family actions. */
function Catalog<F extends EditorFontFamily>(props: EditorFontHubProps<F>) {
  const { library, locale, themeRoot, onOpenChange, scripts } = props;
  const inherited = useQuireKitLocale();
  const zh = (locale ?? inherited).startsWith("zh");
  const text = editorFontHubText.bind(null, zh);
  const [provider, choose] = useState(() => library.families.length ? "" : library.sources[0]?.id ?? "");
  const [editing, configure] = useState<{ id?: string }>();
  useEffect(() => configure(undefined), [library]);
  const [view, setView] = useState("catalog");
  const [script, filter] = useState("all");
  const [settings, expand] = useState(false);
  const [sample, setSample] = useState("");
  const [size, setSize] = useState("24");
  const [download, cache] = useState(true);
  const [feedback, notify] = useState("");
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const task = useEditorTask(library);
  useEffect(() => library.subscribe(refresh), [library]);
  const source = view === "catalog" ? library.sources.find(item => item.id === provider) : undefined;
  const subsets = view === "catalog" ? scripts?.find(item => item.value === script)?.subsets : undefined;
  const catalog = useFontCatalog(library, source, view === "imported", subsets);
  const navigation = editorFontHubNavigation(zh, library.importedFamilies.length, library.sources.length);
  const saved = new Set(library.importedFamilies.map(editorFontKey));
  const mounted = new Set(library.mountedFamilies?.map(font => font.family.toLowerCase()));
  const available = new Set([...mounted, ...library.importedFamilies.map(font => font.family.toLowerCase())]);
  const recommended = !source && view === "catalog" ? library.families.filter(font =>
    !available.has(font.family.toLowerCase()) && library.sources.some(item => item.id === font.sourceId)) : [];
  /** @param tab - Library section. */
  function switchView(tab: string): void {
    configure(undefined);
    setView(tab);
    notify("");
  }
  /** Download serially so one failing provider cannot mask later successes. */
  function addRecommended(): void {
    notify("");
    void task.run(async signal => {
      const errors: string[] = [];
      for (const font of recommended) {
        if (signal.aborted) return;
        try { await library.importFamily(font, download); }
        catch (error) { errors.push(error instanceof Error ? error.message : String(error)); }
      }
      if (signal.aborted) return;
      if (errors.length) throw new Error([...new Set(errors)].join(" · "));
      notify(text("recommendedFontsAdded"));
    });
  }
  return <EditorToolDialog locale={zh ? "zh-CN" : "en"} show {...editorFontHubSurface} title={navigation.title} busy={task.busy} closeOnEsc={!editing}
    {...themeRoot && {themeRoot}} error={task.error} onClose={() => onOpenChange(false)}>
    <EditorFontHubTabs navigation={navigation} view={view} onChange={switchView}>
      {view === "sources" ? <Sources library={library} zh={zh} editing={editing} edit={configure}
        browse={id => { choose(id); switchView("catalog"); }}/> : <>
        <form className="qk-font-hub__catalog-controls" onSubmit={event => {
          event.preventDefault();
          catalog.submit(catalog.draft);
        }}>
          <div className="qk-font-hub__search">
            <QuireInput width="100%" size="sm" clearable leading={<QuireIcon name="search"/>} aria-label={text("searchFontPlaceholder")}
              placeholder={text("searchFontPlaceholder")} value={catalog.draft} onValueChange={catalog.change}/>
            <QuireButton type="submit" variant="outline" size="sm" disabled={!!catalog.blocked || catalog.pending}>
              {text("searchFonts")}
            </QuireButton>
          </div>
          {view === "catalog" && !!library.sources.length && <div className="qk-font-hub__filters">
            <QuireSelect width="100%" size="sm" label={text("selectFontSource")} value={source?.id ?? "local"}
              items={[{value:"local",label:text("recommendedFonts")}, ...library.sources.map(({id,label}) =>
                ({value:id,label:sourceLabel(label, zh)}))]} onValueChange={id => choose(id === "local" ? "" : id ?? "")}/>
            {scripts && <QuireSelect width="100%" size="sm" label={text("filterByLanguage")} value={script}
              items={[{value:"all",label:text("allLanguages")}, ...scripts]} onValueChange={id => filter(id ?? "all")}/>}
          </div>}
        </form>
        {feedback && <span role="status">{feedback}</span>}
        <EditorFontResults label={text("searchResults")}
          summary={<>{text(view === "imported" ? "importedFonts" : !source ? "recommendedFonts" :
            catalog.query.trim() ? "searchResults" : "allFonts")}
            {!catalog.pending && !catalog.blocked && <> · {catalog.total}{catalog.exact ? "" : "+"}</>}</>}
          actions={<>
            {!source && view === "catalog" && <QuireButton variant="outline" size="sm" disabled={task.busy || !recommended.length} onClick={addRecommended}>
              {text("addRecommendedFonts")}
            </QuireButton>}
            <QuireButton variant="ghost" size="sm" title={text("fontPreviewHint")} aria-expanded={settings} onClick={() => expand(!settings)}
              trailing={<QuireIcon name={settings ? "chevronUp" : "chevronDown"}/>}>
              {text("fontPreviewText")}
            </QuireButton>
          </>}
          preview={settings && <div className="qk-font-hub__preview-controls">
            <QuireInput size="sm" value={sample} width="100%" onValueChange={setSample}
              aria-label={text("fontPreviewText")} placeholder={text("fontPreviewText")}/>
            <QuireSelect size="sm" width="100%" value={size} label={text("fontPreviewSize")}
              items={editorFontPreviewSizes} onValueChange={value => setSize(value ?? "24")}/>
          </div>}>
          {catalog.blocked ? <QuireButton onClick={() => {
            switchView("sources");
            if (source && library.configureSource) configure({id:source.id});
          }}>{text("configureFontSource")}</QuireButton>
            : <div className="qk-font-hub__font-list" aria-busy={catalog.pending}>
              {catalog.visible.map(font => <FontRow key={editorFontKey(font)} font={font} hub={props} addingAll={task.busy} zh={zh}
                managed={view === "imported"} mounted={mounted.has(font.family.toLowerCase())}
                installed={saved.has(editorFontKey(font))} available={available.has(font.family.toLowerCase())}
                download={download} sample={sample} size={size}/>)}
              {catalog.pending ? <span role="status">{zh ? "正在搜索" : "Searching"}</span>
                : catalog.error ? <>
                  <span role="alert" className="qk-layout-break">{catalog.error}</span>
                  <QuireButton onClick={() => void catalog.changePage(catalog.page)}>{text("retryFontSearch")}</QuireButton>
                </> : !catalog.visible.length && <span role="status">{text("noFontResults")}</span>}
            </div>}
          {catalog.pages > 1 && <QuirePagination count={catalog.pages} pageSize={1} page={catalog.page} size="sm"
            layout={["previous","compact","next"]} disabled={catalog.pending} onPageChange={catalog.changePage}/>}
        </EditorFontResults>
        {view === "catalog" && !!library.sources.length &&
          <div title={text("fontHubNotice")}>
            <QuireCheckbox label={text("importAndDownload")} checked={download} onCheckedChange={value => cache(value === true)}/>
          </div>}
      </>}
    </EditorFontHubTabs>
  </EditorToolDialog>;
}
