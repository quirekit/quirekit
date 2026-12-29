import { useEffect, useRef } from "react";
import { useQuireKitMessages } from "../../providers/context";
import { useControllable } from "../../shared/state";
import { useControl, useNativeReset } from "../shared/control";
import type { QuireInputProps } from "./types";

/** @param options - Native text model and labeling. @returns Shared form, focus and commit state. */
export function useTextModel(options: Pick<QuireInputProps, "form" | "type" | "autoFocus" | "aria-label" | "placeholder" | "defaultValue"
  | "value" | "onValueChange" | "onValueCommit" | "invalid" | "disabled" | "readOnly" | "required">) {
  const root = useRef<HTMLSpanElement>(null);
  const { input, label, field } = useControl();
  const text = useQuireKitMessages("input");
  const title = options["aria-label"] ?? label;
  const hint = options.placeholder ?? (title ? text.fieldPlaceholder(title) : text.placeholder[options.type ?? "text"]);
  const [value, change] = useControllable(options.value, options.defaultValue ?? "", options.onValueChange);
  const initial = useRef(options.defaultValue ?? "");
  useNativeReset(root, options.form, options.value === undefined ? () => change(initial.current) : undefined);

  // React onChange runs on each edit. Preserve the separate native commit event.
  const commit = options.onValueCommit;
  useEffect(() => {
    const element = root.current?.querySelector<HTMLInputElement | HTMLTextAreaElement>("input,textarea");
    if (!element || !commit) return;
    /** Report the committed text from the native control. */
    const handle = () => commit(element.value);
    element.addEventListener("change", handle);
    return () => element.removeEventListener("change", handle);
  }, [commit, options.type]);
  const disabled = options.disabled ?? field?.disabled ?? false;
  const readOnly = options.readOnly ?? field?.readOnly ?? false;
  const invalid = options.invalid ?? field?.invalid ?? false;
  const required = options.required ?? field?.required ?? false;
  return {
    root, change, value, clearLabel: text.clear, disabled, readOnly, invalid, required,
    native: { id: field?.ids.control, placeholder: hint, value, disabled, readOnly, required, "aria-invalid": invalid || undefined,
      // React focuses on mount without an autofocus attribute. Preserve the target for modal focus traps.
      "data-autofocus": options.autoFocus && !disabled ? "" : undefined,
      "aria-errormessage": input?.["aria-errormessage"], "aria-describedby": input?.["aria-describedby"] }
  };
}
