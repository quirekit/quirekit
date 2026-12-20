import type { ReactNode } from "react";
import type { QuireKitChoicePickerProps, QuireKitChoicePickerItemSlotProps, QuireKitChoiceSubmitRequest,
  QuireKitPresetPickerProps, QuireKitPresetSubmitRequest, QuireKitPresetGalleryItemSlotProps, QuireKitTaskSearchRequest } from "@quirekit/ui/shared";
import type { TaskEvents } from "../types";

/** Selection and service notifications. */
interface PickerEvents<Value, Request> extends TaskEvents {
  /** Controlled committed value. */
  value?: Value | undefined;
  /** Requested model after a successful submission. */
  onValueChange?: (value: Value) => void;
  /** Accepted submission snapshot. */
  onCommit?: (request: Request) => void;
  /** Failure from the current request. */
  onError?: (details: { error: unknown; request: Request }) => void;
  /** No results. */
  empty?: ReactNode;
}

/** Search, option and status slots. */
interface ChoiceEvents extends PickerEvents<readonly string[], QuireKitChoiceSubmitRequest> {
  /** Latest cancellable search. */
  onSearchRequest?: (request: QuireKitTaskSearchRequest) => void;
  /** Completed query. */
  onQueryChange?: (query: string) => void;
  /** Decorate a selectable item. */
  renderItem?: (scope: QuireKitChoicePickerItemSlotProps) => ReactNode;
  /** Override live feedback. */
  renderStatus?: (scope: { busy: boolean; error: string | undefined; selectedCount: number }) => ReactNode;
  /** Additional loading view. */
  loadingContent?: ReactNode;
}

type WithoutModel<T> = T extends unknown ? Omit<T, "modelValue"> : never;
export type QuireChoicePickerProps = WithoutModel<QuireKitChoicePickerProps> & ChoiceEvents;

/** Select one preview with an explicit or immediate commit. */
export interface QuirePresetPickerProps extends Omit<QuireKitPresetPickerProps, "modelValue">, PickerEvents<string | null, QuireKitPresetSubmitRequest> {
  /** Preview content. */
  renderPreview?: (scope: QuireKitPresetGalleryItemSlotProps) => ReactNode;
}
