import { QrCode, useQrCode } from "@ark-ui/react/qr-code";
import type { QuireKitQRCodeDownloadOptions, QuireKitQRCodeFormat } from "@quirekit/ui/shared";
import { useImperativeHandle, useMemo, useRef, type CSSProperties } from "react";
import { withRef } from "../../shared/react";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import { qrCodeStatus } from "./qr-capacity";
import type { QuireQRCodeProps } from "./types";

/** @param props - Payload and export policy. @returns A mounted symbol or a recoverable empty/error state. */
export const QuireQRCode = /* @__PURE__ */ withRef(function QuireQRCode({ value, label, size = 160, errorCorrection = "M", actions, ref, style,
  className, ...rest }: QuireQRCodeProps) {
  const root = useRef<HTMLDivElement>(null);
  const text = useQuireKitMessages("qrCode");
  const width = Number.isFinite(size) && size > 0 ? size : 160;
  const status = qrCodeStatus(value, errorCorrection);
  const encoding = useMemo(() => ({ ecc: errorCorrection, border: 4, invert: false, boostEcc: false }), [errorCorrection]);
  const api = useQrCode({ value: status === "ready" ? value : "", pixelSize: 1, encoding });

  /** @param format - Output image format. @returns The current attached symbol as a data URL. */
  async function getDataUrl(format: QuireKitQRCodeFormat = "png"): Promise<string> {
    await Promise.resolve();
    if (!root.current?.isConnected || root.current.dataset.state !== "ready") throw new Error(text.unavailable);
    return api.getDataUrl(format === "svg" ? "image/svg+xml" : "image/png");
  }

  /** @param options - Desired file format and optional file name. @returns Completion of the download request. */
  async function download(options: QuireKitQRCodeDownloadOptions = {}): Promise<void> {
    const format = options.format ?? "png";
    const dataUrl = await getDataUrl(format);
    const doc = root.current?.ownerDocument;
    if (!doc) throw new Error(text.unmounted);
    const anchor = doc.createElement("a");
    anchor.href = dataUrl;
    anchor.download = options.fileName ?? "qr-code." + format;
    anchor.rel = "noopener";
    doc.body.append(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
    }
  }

  const handle = { status, getDataUrl, download };
  useImperativeHandle(ref, () => handle);
  return <div {...rest} ref={root} className={cx("qk-qr-code", className)} data-state={status}
    style={{ "--qk-qr-code-size": width + "px", ...style } as CSSProperties} data-qk-not-prose="">
    {status === "ready" ? <QrCode.RootProvider value={api} className="qk-qr-code__symbol">
      <QrCode.Frame className="qk-qr-code__frame" width={width} height={width} role="img" aria-label={label}
        focusable="false" shapeRendering="crispEdges">
        <rect width="100%" height="100%" fill="#fff" />
        <QrCode.Pattern fill="#000" />
      </QrCode.Frame>
    </QrCode.RootProvider> : <div className="qk-qr-code__fallback" role="group" aria-label={label}>
      {status === "empty" ? text.empty : text.error}
    </div>}
    {actions != null && <div className="qk-qr-code__actions">
      {typeof actions === "function" ? actions(handle) : actions}
    </div>}
  </div>;
});
