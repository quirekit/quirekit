import type { Messages } from "../../locale/components/field";
import type { FieldFeedbackOptions, QuireKitFieldStatus } from "./types";

/**
 * Keep one feedback channel with validation taking priority over transient status.
 * @param options - Field state and any host-provided text.
 * @param text - Localized defaults.
 * @returns The active message, if any.
 */
export function fieldFeedback(options: FieldFeedbackOptions, text: Messages): { status: QuireKitFieldStatus; message: string } | undefined {
  if (options.invalid) return { status: "error", message: options.errorText ?? text.invalid };
  if (options.busy) return { status: "busy", message: options.busyText ?? text.busy };
  if (options.disabled && options.disabledReason !== undefined) return { status: "disabled", message: options.disabledReason };
  if (options.mixed) return { status: "mixed", message: options.mixedText ?? text.mixed };
  if (options.description !== undefined) return { status: "description", message: options.description };
  return undefined;
}
