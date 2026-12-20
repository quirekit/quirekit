import { FileUpload, useFileUploadContext } from "@ark-ui/react/file-upload";
import { getQuireKitFileUploadErrorMessage } from "@quirekit/ui/shared";
import { withRef } from "../../shared/react";
import { QuireIconButton } from "../../button/button";
import { HorizontalStrip } from "../../content/attachment/strip";
import { QuireFileIcon } from "../../display/identity/file-icon";
import { useQuireKitMessages } from "../../providers/context";
import { QuireIcon } from "../../providers/icon";
import { cx } from "../../shared/classes";
import type { QuireFileUploadListProps } from "./types";

/** @param props - Accepted and rejected row presentation. @returns A collection owned by the surrounding upload. */
export const QuireFileUploadList = /* @__PURE__ */ withRef(function QuireFileUploadList({ layout = "list", showRejections = true, renderItem, renderRejection,
  empty, onRemove, className, ...rest }: QuireFileUploadListProps) {
  const upload = useFileUploadContext();
  const text = useQuireKitMessages("fileUpload");
  const disabled = upload.disabled || upload.readOnly;

  /** @param file - Target file. @param type - Collection to update. */
  function remove(file: File, type: "accepted" | "rejected"): void {
    if (disabled) return;
    upload.deleteFile(file, type);
    onRemove?.(file);
  }

  return <div {...rest} className={cx("qk-file-upload__collection", className)} data-layout={layout}>
    {upload.acceptedFiles.length > 0 ? <HorizontalStrip enabled={layout === "strip"}>
      <FileUpload.ItemGroup className="qk-file-upload__list" type="accepted">
        {upload.acceptedFiles.map((file, index) => {
          const image = file.type.startsWith("image/");
          const overlay = layout === "strip" && image;
          return <FileUpload.Item key={`${file.name}-${file.size}-${file.lastModified}`} className="qk-file-upload__item"
            data-media={image ? "image" : "file"} file={file}>
            {renderItem ? renderItem({ file, index, sizeText: upload.getFileSize(file), remove: () => remove(file, "accepted") }) : <>
              <div className="qk-file-upload__preview" aria-hidden="true">
                <QuireFileIcon name={file.name} mediaType={file.type} size={28} />
                <FileUpload.ItemPreview className="qk-file-upload__preview-image-wrap" type="image/*">
                  <FileUpload.ItemPreviewImage className="qk-file-upload__preview-image" />
                </FileUpload.ItemPreview>
              </div>
              <div className="qk-file-upload__item-content">
                <FileUpload.ItemName className="qk-file-upload__item-name" title={file.name} />
                <FileUpload.ItemSizeText className="qk-file-upload__item-size" />
              </div>
              <QuireIconButton className="qk-file-upload__delete" label={text.remove(file.name)} size="xs"
                shape={overlay ? "circle" : "rounded"} variant={overlay ? "solid" : "ghost"}
                disabled={disabled} onClick={() => remove(file, "accepted")}>
                <QuireIcon name="close" size={16} />
              </QuireIconButton>
            </>}
          </FileUpload.Item>;
        })}
      </FileUpload.ItemGroup>
    </HorizontalStrip> : empty}
    {showRejections && upload.rejectedFiles.length > 0 && <FileUpload.ItemGroup className="qk-file-upload__rejections" type="rejected">
      {upload.rejectedFiles.map((rejection, index) => {
        const { file } = rejection;
        const message = getQuireKitFileUploadErrorMessage(rejection.errors, text);
        return <FileUpload.Item key={`${file.name}-${file.size}-${index}`} className="qk-file-upload__rejection" file={file}>
          {renderRejection ? renderRejection({ rejection, index, message, remove: () => remove(file, "rejected") }) : <>
            <QuireIcon className="qk-file-upload__rejection-icon" name="triangleAlert" size={20} />
            <div className="qk-file-upload__item-content">
              <FileUpload.ItemName className="qk-file-upload__item-name" />
              <span className="qk-file-upload__rejection-message">{message}</span>
            </div>
            <QuireIconButton className="qk-file-upload__delete" label={text.remove(file.name)} size="xs"
              disabled={disabled} onClick={() => remove(file, "rejected")}>
              <QuireIcon name="close" size={16} />
            </QuireIconButton>
          </>}
        </FileUpload.Item>;
      })}
    </FileUpload.ItemGroup>}
  </div>;
});
