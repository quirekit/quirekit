import { FileUpload, useFileUploadContext } from "@ark-ui/react/file-upload";
import { createFileUploadBatch, fileUploadSizeHint } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef, useState } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitLocale, useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import { QuireFileUploadList } from "./list";
import type { QuireFileUploadProps } from "./types";

/** @returns The sole native file control, initialized from the accepted model for form submission. */
function HiddenInput() {
  const input = useRef<HTMLInputElement>(null);
  const { acceptedFiles } = useFileUploadContext();
  useLayoutEffect(() => {
    const node = input.current;
    if (!node || !node.files || typeof DataTransfer === "undefined") return;
    if (node.files.length === acceptedFiles.length && acceptedFiles.every((file, index) => node.files![index] === file)) return;
    const transfer = new DataTransfer();
    acceptedFiles.forEach(file => transfer.items.add(file));
    node.files = transfer.files;
  }, [acceptedFiles]);
  return <FileUpload.HiddenInput ref={input} />;
}

/** @param props - Native selection, validation and composition policy. @returns A single Ark file-upload owner. */
export const QuireFileUpload = /* @__PURE__ */ withRef(function QuireFileUpload({ label, description, hint, accept, multiple = false, maxFiles = 5, maxFileSize = Infinity,
  minFileSize = 0, value, defaultFiles = [], allowDrop = true, clearable = true, disabled = false, readOnly = false,
  invalid = false, required = false, name, validate, onValueChange, onFileAccept, onFileReject, onFileChange,
  renderDropzone, renderItem, renderRejection, empty, children, className, ...rest }: QuireFileUploadProps) {
  const [batch] = useState(createFileUploadBatch);
  const text = useQuireKitMessages("fileUpload");
  const locale = useQuireKitLocale();
  const limit = multiple ? Math.max(1, maxFiles) : 1;
  const instruction = description ?? text.dropzone;
  const guidance = hint ?? text.hint({ multiple, maxFiles: limit,
    ...(Number.isFinite(maxFileSize) && { maxFileSize: fileUploadSizeHint(maxFileSize) }) });
  return <FileUpload.Root {...rest} {...(value === undefined ? { defaultAcceptedFiles: defaultFiles } : { acceptedFiles: value })}
    {...(accept !== undefined && { accept })} {...(name !== undefined && { name })} {...(validate && { validate })}
    className={cx("qk-file-upload", invalid && "qk-file-upload--invalid", className)} maxFiles={limit}
    maxFileSize={maxFileSize} minFileSize={minFileSize} allowDrop={allowDrop} disabled={disabled} readOnly={readOnly}
    invalid={invalid} required={required} locale={locale}
    translations={{ dropzone: instruction, itemPreview: file => text.preview(file.name), deleteFile: file => text.remove(file.name) }}
    onFileAccept={details => {
      batch.accept(details.files);
      onValueChange?.(details.files);
      onFileAccept?.(details);
    }}
    onFileChange={details => onFileChange?.(batch.change(details))}
    onFileReject={details => onFileReject?.(details)}>
    <FileUpload.Context>{upload => <>
      <FileUpload.Label className={children != null ? "sr-only" : "qk-file-upload__label"}>
        {label}{required && <span className="qk-file-upload__required" aria-hidden="true">*</span>}
      </FileUpload.Label>
      {typeof children === "function" ? children({
        acceptedFiles: upload.acceptedFiles, rejectedFiles: upload.rejectedFiles, disabled: upload.disabled || upload.readOnly,
        openFilePicker: () => { if (!upload.disabled && !upload.readOnly) upload.openFilePicker(); },
        addTransferFiles: transfer => upload.setClipboardFiles(transfer)
      }) : children ?? <>
        <FileUpload.Dropzone className="qk-file-upload__dropzone">
          {renderDropzone ? renderDropzone({ dragging: upload.dragging, maxFilesReached: upload.maxFilesReached,
            remainingFiles: upload.remainingFiles }) : <>
            <span className="qk-file-upload__dropzone-icon" aria-hidden="true"><QuireIcon name="upload" size={20} /></span>
            <strong className="qk-file-upload__description">{instruction}</strong>
            <span className="qk-file-upload__hint">{guidance}</span>
          </>}
        </FileUpload.Dropzone>
        <div className="qk-file-upload__actions">
          <FileUpload.Trigger className="qk-file-upload__trigger"><QuireIcon name="upload" size={16} />{text.choose}</FileUpload.Trigger>
          {clearable && upload.acceptedFiles.length > 0 &&
            <FileUpload.ClearTrigger className="qk-file-upload__clear">{text.clearAll}</FileUpload.ClearTrigger>}
          <span className="qk-file-upload__count" aria-live="polite">{text.selected(upload.acceptedFiles.length, limit)}</span>
        </div>
        {(upload.acceptedFiles.length > 0 || upload.rejectedFiles.length > 0 || empty != null) &&
          <QuireFileUploadList renderItem={renderItem} renderRejection={renderRejection} empty={empty} />}
      </>}
    </>}</FileUpload.Context>
    <HiddenInput />
  </FileUpload.Root>;
});
