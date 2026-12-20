import { ark } from "@ark-ui/react/factory";
import { defaultControlSize, observeTextareaSize } from "@quirekit/ui/shared";
import { useLayoutEffect, useRef } from "react";
import { withRef } from "../../shared/react";
import { cx } from "../../shared/classes";
import { useTextModel } from "./model";
import type { QuireTextareaProps } from "./types";

/** @param props - Multiline text model, native attributes and sizing policy. @returns A focusable textarea. */
export const QuireTextarea = /* @__PURE__ */ withRef(function QuireTextarea(props: QuireTextareaProps) {
  const { variant, size = defaultControlSize, width = "320px", rows = 4, autoResize = false, maxRows, resize = "none",
    showCount, className, style, onChange, onValueChange, onValueCommit, invalid, defaultValue, value, placeholder, ...rest } = props;
  const model = useTextModel(props);
  const observation = useRef<ReturnType<typeof observeTextareaSize> | undefined>(undefined);
  useLayoutEffect(() => {
    const root = model.root.current!;
    if (!autoResize) {
      const field = root.querySelector("textarea");
      field?.style.removeProperty("height");
      field?.style.removeProperty("min-height");
      return;
    }
    observation.current = observeTextareaSize(root, () => ({ enabled: true, rows, maxRows }));
    return () => { observation.current?.release(); observation.current = undefined; };
  }, [model.root, autoResize, rows, maxRows]);
  useLayoutEffect(() => { observation.current?.schedule(); }, [model.value, size, showCount]);
  return <span ref={model.root} style={{ width, ...style }} className={cx("qk-textarea", "qk-textarea--" + size,
    variant === "embedded" && "qk-textarea--embedded", model.invalid && "qk-textarea--invalid",
    model.disabled && "qk-textarea--disabled", className)}>
    <ark.textarea {...model.native} {...rest} rows={rows} onChange={event => {
      onChange?.(event);
      if (!model.disabled && !model.readOnly) model.change(event.currentTarget.value);
    }} className={cx("qk-textarea__field", "qk-textarea__field--resize-" + (autoResize ? "none" : resize),
      showCount && "qk-textarea__field--counted")} />
    {showCount && <span aria-hidden="true" className="qk-textarea__count">
      {model.value.length}{props.maxLength !== undefined && "/" + props.maxLength}
    </span>}
  </span>;
});
