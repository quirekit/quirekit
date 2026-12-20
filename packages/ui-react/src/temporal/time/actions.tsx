import { QuireButton } from "../../button/button";
import { useQuireKitMessages } from "../../providers/context";
import { cx } from "../../shared/classes";
import type { ActionProps } from "./types";

/** @param props - Current draft and commit policy. @returns One status channel and localized actions for all clock panels. */
export function Actions({ message, invalid, disabled, footer, now, cancel, confirm }: ActionProps) {
  const text = useQuireKitMessages("picker");
  return <>
    <p className={cx("qk-time-picker__message", invalid && "text-qk-danger-text")} role="status">{message}</p>
    {footer != null && <div className="qk-time-picker__shortcuts">{footer}</div>}
    <div className="qk-time-picker__footer">
      <QuireButton size="sm" variant="text" onClick={now}>{text.now}</QuireButton>
      <span className="qk-time-picker__spacer" />
      <QuireButton size="sm" variant="soft" onClick={cancel}>{text.cancel}</QuireButton>
      <QuireButton size="sm" color="primary" variant="solid" disabled={disabled} onClick={confirm}>{text.confirm}</QuireButton>
    </div>
  </>;
}
