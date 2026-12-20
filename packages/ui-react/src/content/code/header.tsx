import { withRef } from "../../shared/react";
import { QuireClipboard } from "../../navigation";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { QuireCodeBlockHeaderProps } from "./types";

/** @param props - Original source and optional action-time getter. @returns Copy control with localized feedback. */
export function SourceCopy({ code = "", getCode, onCopy, onCopyError }: QuireCodeBlockHeaderProps) {
  const text = useQuireKitMessages("codeBlock");
  return <QuireClipboard value={code} getValue={getCode} target={text.copyTarget} mode="icon" variant="text"
    onStatusChange={() => onCopy?.()} onCopyError={details => onCopyError?.(details)} />;
}

/** @param props - Filename, language and host controls. @returns The reusable code header. */
export const QuireCodeBlockHeader = /* @__PURE__ */ withRef(function QuireCodeBlockHeader({ code = "", getCode, filename, language, copy = true,
  title, actions, onCopy, onCopyError, className, ...rest }: QuireCodeBlockHeaderProps) {
  const text = useQuireKitMessages("codeBlock");
  return <div {...rest} className={cx("qk-code-block__header", className)} data-qk-not-prose="">
    <div className="qk-code-block__title">
      {title ?? <>
        <span className="qk-code-block__filename">{filename || language || text.code}</span>
        {filename && language && <span className="qk-code-block__language">{language}</span>}
      </>}
    </div>
    <div className="qk-code-block__actions">
      {actions}
      {copy && <SourceCopy code={code} {...(getCode && { getCode })} onCopy={onCopy} onCopyError={onCopyError} />}
    </div>
  </div>;
});
