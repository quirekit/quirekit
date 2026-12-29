import { useState } from "react";
import { mdFileClasses as classes, mdImportPresentation } from "@quirekit/md-editor/controls";
import { QuireButton, QuireCodeBlock, QuireField, QuireFileIcon, QuireFileUpload, QuireFileUploadList,
  QuireIcon, QuireIconButton, QuireTextarea } from "@quirekit/ui-react";
import { useMdControls } from "../controls/context";

/** @param props - The current import draft. @returns File selection, preview and a source editor without editing the document. */
export function ImportSource({ word, disabled, body, update, choose }: {
  word: boolean; disabled: boolean; body: string; update: (value: string) => void; choose: (file?: File) => void;
}) {
  const { text, locale } = useMdControls();
  const [files, setFiles] = useState<File[]>([]), [editing, setEditing] = useState(false);
  const { hint, ...source } = mdImportPresentation(word, locale);
  /** @param file - Uploaded or rejected file. @param remove - Discard the entry. @returns A named removal action. */
  function removeButton(file: File, remove: () => void) {
    return <QuireIconButton label={text.removeFile + " " + file.name} size="xs" variant="ghost" onClick={remove}>
      <QuireIcon name="close" />
    </QuireIconButton>;
  }
  return <>
    <QuireFileUpload {...source} allowDrop={false} value={files} onFileChange={({acceptedFiles}) => {
      setFiles(acceptedFiles);
      if (acceptedFiles[0] !== files[0]) { setEditing(false); choose(acceptedFiles[0]); }
    }}>{upload => <>
      <div className={classes.upload}>
        <QuireButton leading={<QuireIcon name="upload" />} disabled={upload.disabled} onClick={upload.openFilePicker}>{source.label}</QuireButton>
        <span className={classes.metadata}>{hint}</span>
      </div>
      {!!(upload.acceptedFiles.length || upload.rejectedFiles.length) && <QuireFileUploadList layout="compact"
        renderItem={({file, sizeText, remove}) => <>
          <QuireFileIcon name={file.name} mediaType={file.type} size={28} />
          <div className={classes.file}><p className={classes.name} title={file.name}>{file.name}</p><p className={classes.metadata}>{sizeText}</p></div>
          {removeButton(file, remove)}
        </>}
        renderRejection={({rejection, remove}) => <>
          <QuireIcon name="triangleAlert" />
          <p className={classes.file}>{rejection.file.name + " — " + hint}</p>
          {removeButton(rejection.file, remove)}
        </>} />}
    </>}</QuireFileUpload>
    {editing ? <>
      <QuireField label={text.markdownSource} width="100%">
        {({controlProps}) => <QuireTextarea {...controlProps} rows={8} width="100%" value={body} disabled={disabled} onValueChange={update} />}
      </QuireField>
      <QuireButton size="sm" variant="text" onClick={() => setEditing(false)}>{text.preview}</QuireButton>
    </> : <QuireCodeBlock code={body} language="markdown" filename="document.md" aria-label={text.markdownSource}
      maxHeight={240} wrap actions={<QuireButton size="sm" variant="text" disabled={disabled} onClick={() => setEditing(true)}>{text.editPreview}</QuireButton>} />}
  </>;
}
