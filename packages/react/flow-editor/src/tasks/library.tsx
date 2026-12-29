import { useEffect, useRef, useState } from "react";
import { QuireButton, QuireDialogContent, QuireIcon, QuireInput, QuireSegmented } from "@quirekit/ui-react";
import { appendFlowLibrary, applyFlowLibraryItem, saveFlowLibraryItem, removeFlowLibraryItem, createLocalFlowLibraryStore, flowEditorFailure, flowEditorText,
  flowLibraryLimit, parseFlowLibrary, readFlowLibrarySnapshot, serializeFlowLibrary, type FlowLibrary, type FlowLibraryItem, type FlowLibrarySnapshot } from "@quirekit/flow-editor/controls";
import type { PanelProps } from "../workspace/types";
import { usePreview, useSvgUrl, useTask } from "./preview";

/** @param props - Editor and task ownership. @returns Local reusable library with revision-checked writes. */
export function Library({ scope, close, task }: PanelProps) {
  const { source, error, busy, perform } = useTask(scope);
  const t = flowEditorText.bind(null, scope.locale), file = useRef<HTMLInputElement>(null);
  const [store] = useState(() => scope.options.libraryStore ?? createLocalFlowLibraryStore(window));
  const [snapshot, setSnapshot] = useState<FlowLibrarySnapshot>(), [failure, fail] = useState(""), [generation, refresh] = useState(0);
  const [selected, select] = useState(""), [query, setQuery] = useState(""), [filter, setFilter] = useState("all");
  const [kind, edit] = useState(task.slice(8)), [name, rename] = useState(""), [confirm, remove] = useState<FlowLibraryItem>();
  const [original, beginRename] = useState<FlowLibraryItem>(), [status, report] = useState("");
  const reading = useRef(0);
  const [fragment] = useState(() => scope.state!.selectedIds.length ? scope.engine!.getSelection() : undefined);
  useEffect(() => {
    const controller = new AbortController(), { signal } = controller;
    /** Discard stale reads on concurrent library mutations. */
    function read(): void {
      const current = ++reading.current;
      void store.read(signal).then(value => {
        if (!signal.aborted && reading.current === current) { setSnapshot(readFlowLibrarySnapshot(value)); fail(""); }
      }).catch(reason => { if (!signal.aborted && reading.current === current) fail(flowEditorFailure(scope.locale, reason)); });
    }
    read();
    const stop = store.subscribe(read);
    return () => { controller.abort(); stop(); };
  }, [store, generation, scope.locale]);
  const items = snapshot?.library.items.filter(item => (filter === "all" || item.kind === filter) && item.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())) ?? [];
  const choice = items.find(item => item.id === selected);
  const documentModel = kind === "template" ? source : kind === "component" ? fragment : kind === "rename" ? original?.document : choice?.document;
  const { snapshot: preview, setMount, error: previewError } = usePreview(documentModel, scope.locale, scope.theme);
  const url = useSvgUrl(preview?.svg);
  /** @param update - Atomic library edit. @param success - Only update the visible selection after storage commits. */
  function write(update: (library: FlowLibrary) => FlowLibrary | Promise<FlowLibrary>, success: () => void): void {
    if (!snapshot) return;
    report("");
    perform(async signal => {
      const next = await update(snapshot.library); signal.throwIfAborted();
      try {
        const result = await store.write(next, snapshot.revision, signal); signal.throwIfAborted();
        ++reading.current;
        setSnapshot(readFlowLibrarySnapshot(result)); edit(""); beginRename(undefined); rename(""); remove(undefined); success();
      } catch (reason) {
        if (!signal.aborted) refresh(value => value + 1);
        throw reason;
      }
    });
  }
  /** Preserve the exact item being renamed when another tab updates the library. */
  function save(): void {
    if (!documentModel) return;
    let id: string;
    write(library => {
      const result = saveFlowLibraryItem(library, { kind: original?.kind ?? (kind === "template" ? kind : "component"), name, document: documentModel }, original);
      id = result.item.id;
      return result.library;
    }, () => { select(id); report(t("已保存到图形库")); });
  }
  /** Download only verified library records. */
  function download(): void {
    if (!snapshot) return;
    const url = URL.createObjectURL(new Blob([serializeFlowLibrary(snapshot.library)], { type: "application/json" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = t("我的图形库") + ".json";
    anchor.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <QuireDialogContent title={t("我的图形库")} description={t("收藏整张图或常用组件，在其他图中继续使用。")} size="large" width={1000} className="qk-flow-library"
    errorText={error || failure || previewError} busy={busy} status={error || failure || previewError || status || t(scope.options.libraryStore ? "使用宿主提供的共享图形库。" : "保存在本机同源图形库；导出库文件可迁移到其他站点。")}
    footer={<><QuireButton variant="ghost" disabled={busy} onClick={() => refresh(generation + 1)}>{t("刷新")}</QuireButton>
      <QuireButton variant="ghost" disabled={busy || !snapshot} onClick={() => file.current?.click()}>{t("导入库文件")}</QuireButton>
      <QuireButton variant="ghost" disabled={busy || !snapshot} onClick={download}>{t("导出库文件")}</QuireButton>
      <QuireButton variant="outline" onClick={close}>{t("关闭")}</QuireButton>
      <QuireButton variant="solid" color="primary" disabled={busy || !source || scope.locked || !!kind || !choice} onClick={() => {
        if (choice && source && scope.engine) {
          const owner = scope.engine;
          perform(async signal => {
            const current = await owner.getDocument(); signal.throwIfAborted();
            applyFlowLibraryItem(owner, choice, source, current); close();
          });
        }
      }}>{t(choice?.kind === "component" ? "插入组件" : "使用模板")}</QuireButton></>}>
    {!kind && <div className="qk-flow-library__tools">
      <QuireSegmented label={t("素材类型")} value={filter} onValueChange={value => value && setFilter(value)}
        items={[{ value: "all", label: t("全部") }, { value: "template", label: t("我的模板") }, { value: "component", label: t("我的组件") }]} />
      <QuireInput value={query} onValueChange={setQuery} placeholder={t("搜索图形")} aria-label={t("搜索图形")} clearable />
      <div className="qk-flow-library__actions"><QuireButton variant="outline" onClick={() => edit("template")}>{t("保存整图为模板")}</QuireButton>
        <QuireButton variant="outline" disabled={!fragment} onClick={() => edit("component")}>{t("保存选区为组件")}</QuireButton></div>
    </div>}
    <div className="qk-flow-library__body">{kind ? <div className="qk-flow-library__draft">
      <QuireInput value={name} onValueChange={rename} aria-label={t("名称")} placeholder={t("起一个便于查找的名称")} maxLength={80} />
      <div className="qk-flow-library__actions"><QuireButton variant="ghost" disabled={busy} onClick={() => { edit(""); beginRename(undefined); rename(""); }}>{t("取消编辑")}</QuireButton>
        <QuireButton color="primary" variant="solid" disabled={busy || !snapshot || !name.trim() || !documentModel} onClick={save}>{t("保存到图形库")}</QuireButton></div>
    </div> : <div className="qk-flow-library__list" role="group" aria-label={t("我的图形列表")}>
      {items.map(item => <QuireButton key={item.id} variant="ghost" aria-label={item.name} aria-pressed={selected === item.id}
        className="qk-flow-library__item" onClick={() => { select(item.id); remove(undefined); }}>
        <span className="qk-flow-library__item-content"><QuireIcon name={item.kind === "template" ? "layoutGrid" : "group"} size={20} />
          <span className="qk-flow-library__item-copy">{item.name}<small>{t(item.kind === "template" ? "模板" : "组件")} · {t("{count} 个图形", { count: item.document.nodes.length })}</small></span></span></QuireButton>)}
      {!items.length && <p className="qk-flow-library__empty">{t(snapshot ? query ? "没有匹配的图形" : "还没有收藏，先保存一张图或一个组件。" : "正在读取图形库…")}</p>}
    </div>}
      <aside className="qk-flow-library__detail" aria-label={t("我的图形预览")}>
        <div className="qk-flow-library__preview">{url ? <img src={url} alt={t("所选图形预览")} /> : <span>{t(documentModel ? "生成预览…" : "选择图形查看预览")}</span>}</div>
        {choice && !kind && <><h3>{choice.name}</h3><div className="qk-flow-library__actions">
          <QuireButton variant="ghost" onClick={() => { edit("rename"); beginRename(choice); rename(choice.name); }}>{t("重命名")}</QuireButton>
          <QuireButton variant="ghost" onClick={() => remove(choice)}>{t("删除")}</QuireButton></div></>}
        {confirm && choice === confirm && !kind && <div className="qk-flow-library__confirm" role="alert"><p>{t("删除“{name}”？已插入的图形不会受影响。", { name: confirm.name })}</p>
          <QuireButton variant="ghost" onClick={() => remove(undefined)}>{t("保留")}</QuireButton>
          <QuireButton variant="solid" onClick={() => write(library => removeFlowLibraryItem(library, confirm), () => { select(""); report(t("已删除")); })}>{t("确认删除")}</QuireButton></div>}
      </aside>
    </div>
    <div ref={setMount} className="qk-flow-library__renderer" aria-hidden="true" />
    <input ref={file} type="file" accept=".json,application/json" hidden onChange={event => {
      const file = event.target.files?.[0]; event.target.value = "";
      let count = 0;
      if (file) write(async library => {
        if (file.size > flowLibraryLimit * 3) throw new RangeError("图形库文件过大");
        const imported = parseFlowLibrary(await file.text());
        count = imported.items.length;
        return appendFlowLibrary(library, imported);
      }, () => report(t("已导入 {count} 项", { count })));
    }} />
  </QuireDialogContent>;
}
