import { useEffect, useState } from "react";
import { defaultExportTemplateReference, readExportTemplate, type ExportTemplateReference } from "@quirekit/export-template";
import { captureMdFile, mdEditorMessages, withMdImageStorage, type MdEditorLocale, type MdFileConversion, type MdFileMode } from "@quirekit/md-editor/controls";
import type { MsfeEditor } from "@quirekit/msfe-core";
import type { MdEditorProps } from "../types";
import { Surface } from "../toolbar/surface";
import { FileDialog } from "./dialog";

/** @param host - Capabilities supplied by this editor. @param locale - Display language.
 * @returns The file intent dispatchers and review UI with immutable conversion inputs. */
export function useFiles(host: MdEditorProps, locale: MdEditorLocale) {
  const [local, setLocal] = useState(defaultExportTemplateReference), [name, setName] = useState("");
  const [picker, setPicker] = useState(false), [task, setTask] = useState<Omit<MdFileConversion, "signal">>();
  const selected = host.exportStyle ?? local, templates = host.templates, text = mdEditorMessages[locale];
  const hasGallery = !!templates && !!host.renderExportTemplates;
  useEffect(() => { if (!hasGallery) setPicker(false); }, [hasGallery]);
  useEffect(() => () => task?.intent.anchor?.release(), [task?.intent.anchor]);
  useEffect(() => {
    if (!templates || selected.id === defaultExportTemplateReference.id) { setName(text.defaultExportStyle); return; }
    const operation = new AbortController();
    setName(locale === "en" ? "Loading…" : "正在读取…");
    void readExportTemplate(templates, selected, operation.signal).then(
      item => { if (!operation.signal.aborted) setName(item.name); },
      () => { if (!operation.signal.aborted) setName(text.unavailableExportStyle); });
    return () => operation.abort();
  }, [templates, selected.id, selected.revision, locale, text]);
  /** @param editor - Source owner. @param mode - Requested import or export. @param id - Optional exporter id. */
  function file(editor: MsfeEditor, mode: MdFileMode, id?: string) {
    if (picker || task) return;
    const intent = captureMdFile(editor, mode, id, host, selected);
    if (!intent) return;
    const { converter, ...policy } = host.docx || { converter: undefined };
    setTask({ intent, ownerDocument: editor.element.ownerDocument, converter, policy: withMdImageStorage(policy, host.images),
      features: { ...(host.containers !== undefined ? { containers: host.containers } : {}),
        ...(host.extras !== undefined ? { extras: host.extras } : {}) } });
  }
  /** @param item - Explicitly selected library revision. */
  function choose(item: ExportTemplateReference) {
    const reference = Object.freeze({ id: item.id, revision: item.revision });
    setLocal(reference);
    host.onExportStyleChange?.(reference);
    setPicker(false);
    if (task) setTask({ ...task, intent: { ...task.intent, templateReference: reference } });
  }
  const template = hasGallery ? () => setPicker(true) : undefined;
  const close = () => setPicker(false);
  const gallery = picker && templates && host.renderExportTemplates?.({ provider: templates, locale, selected, choose, close });
  /** Discard only document-local task state. Controlled selections remain with their host. */
  function reset(): void {
    setTask(undefined);
    setPicker(false);
    setLocal(defaultExportTemplateReference);
  }
  return { file, template, reset, name: template ? name : undefined, busy: !!task || picker, surface: <>
    {task && <FileDialog task={task} close={() => setTask(undefined)} template={template} />}
    {gallery && (host.exportTemplateDialog ? gallery : <Surface title={text.exportStyle} size="large" close={close}>{gallery}</Surface>)}
  </> };
}
