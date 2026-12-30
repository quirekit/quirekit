import { resolveQuireKitFileIdentity } from "@quirekit/ui/shared";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import type { QuireFileIconProps } from "./types";

/** @param props - File name, MIME type or override. @returns A file badge with an optional accessible name. */
export const QuireFileIcon = /* @__PURE__ */ withRef(function QuireFileIcon({ name, mediaType, kind, size = 32, label, className, ...rest }: QuireFileIconProps) {
  const identity = resolveQuireKitFileIdentity({ name, mediaType, kind });
  const width = Number.isFinite(size) && size > 0 ? size : 32;
  return <svg {...rest} className={cx("qk-file-icon", className)} data-kind={identity.kind}
    viewBox="0 0 32 40" width={width} height={width * 1.25} role={label ? "img" : undefined}
    aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
    <path fill="currentColor" d="M5 0h15l12 12v23a5 5 0 0 1-5 5H5a5 5 0 0 1-5-5V5a5 5 0 0 1 5-5Z" />
    <path fill="white" fillOpacity=".32" d="M20 0v8a4 4 0 0 0 4 4h8Z" />
    {identity.mark ? <>
      {identity.mark.fill && <path className="qk-file-icon__mark" d={identity.mark.fill} />}
      {identity.mark.stroke && <path className="qk-file-icon__stroke" d={identity.mark.stroke} />}
    </> : <text className="qk-file-icon__badge" x="16" y="28" textAnchor="middle" fontSize={identity.badge.length === 1 ? 17 : 9}>
      {identity.badge}
    </text>}
  </svg>;
});
