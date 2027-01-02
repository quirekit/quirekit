import type {
  QuireKitControlSize, QuireKitEditableActivationMode, QuireKitEditableSlotProps, QuireKitEditableSubmitMode,
  QuireKitEditableVariant,
  QuireKitTagsInputInvalidDetails, QuireKitTagsInputItemSlotProps, QuireKitTagsInputValidateDetails
} from "@quirekit/ui/shared";
import type { ReactNode } from "react";

/** Common field model and feedback for inline editors. */
interface EditOptions<Value> {
  /** Accessible field label. */
  label: string;
  /** Native form key. */
  name?: string;
  /** Explicit owner form. */
  form?: string;
  /** Controlled editor contents. */
  value?: Value;
  /** Initial contents. */
  defaultValue?: Value;
  /** Hint for an empty editor. */
  placeholder?: string;
  /** Input length limit. */
  maxLength?: number;
  /** Prevent focus, changes and submission. */
  disabled?: boolean;
  /** Preserve focus without allowing changes. */
  readOnly?: boolean;
  /** Require a non-empty value. */
  required?: boolean;
  /** External validation error. */
  invalid?: boolean;
  /** Normal helper text. */
  description?: string;
  /** Externally supplied validation message. */
  errorText?: string;
  /** Additional root class. */
  className?: string;
}

/** Inline editor with separately controlled draft and editing state. */
export interface QuireEditableProps extends EditOptions<string> {
  /** Plain text edited from its trailing icon, or a block that highlights and edits from any point. */
  variant?: QuireKitEditableVariant;
  /** Interaction that enters editing. Defaults to click for block, none for plain, and click for plain without controls. */
  activationMode?: QuireKitEditableActivationMode;
  /** Action that commits a draft. */
  submitMode?: QuireKitEditableSubmitMode;
  /** Use content width. */
  autoResize?: boolean;
  /** Controlled editing state. */
  edit?: boolean;
  /** Initially show the input. */
  defaultEdit?: boolean;
  /** Select the draft on focus. */
  selectOnFocus?: boolean;
  /** Show editing actions. */
  controls?: boolean;
  /** Visually hide the label. */
  hideLabel?: boolean;
  /** Requested draft text. */
  onValueChange?: (value: string) => void;
  /** Text accepted by the submit action. */
  onValueCommit?: (value: string) => void;
  /** Value restored on cancel. */
  onValueRevert?: (value: string) => void;
  /** Enter or leave editing. */
  onEditChange?: (edit: boolean) => void;
  /** Custom read-only contents. */
  renderPreview?: (state: QuireKitEditableSlotProps) => ReactNode;
  /** Custom editor actions. */
  renderControls?: (state: QuireKitEditableSlotProps) => ReactNode;
}

/** Editable tags with localized validation, clipboard policy and native serialization. */
export interface QuireTagsInputProps extends EditOptions<readonly string[]> {
  /** Input size. */
  size?: QuireKitControlSize;
  /** Width of the whole field. */
  width?: string | number;
  /** Maximum tag count. */
  max?: number;
  /** Separator between pasted values. */
  delimiter?: string | RegExp;
  /** Accept paste as a list of tags. */
  addOnPaste?: boolean;
  /** Allow repeated normalized values. */
  allowDuplicates?: boolean;
  /** Allow values beyond max. */
  allowOverflow?: boolean;
  /** Enable inline editing of committed tags. */
  editable?: boolean;
  /** Discard or commit the draft on blur. */
  blurBehavior?: "clear" | "add";
  /** Show clear-all action. */
  clearable?: boolean;
  /** Normalize each tag before validation. */
  sanitizeValue?: (value: string) => string;
  /** Validate the next tag against the current collection. */
  validate?: (details: QuireKitTagsInputValidateDetails) => boolean;
  /** Requested committed tags. */
  onValueChange?: (value: string[]) => void;
  /** Uncommitted input text. */
  onInputValueChange?: (inputValue: string) => void;
  /** Rejection details. */
  onValueInvalid?: (details: QuireKitTagsInputInvalidDetails) => void;
  /** Custom tag and removal action. */
  renderItem?: (state: QuireKitTagsInputItemSlotProps) => ReactNode;
  /** Content before the tag text, such as a colour button; its presses neither select nor edit the tag. */
  renderItemStart?: (state: { value: string; index: number }) => ReactNode;
  /** Header summary. */
  renderMeta?: (state: { count: number; atMax: boolean }) => ReactNode;
  /** Accessible feedback contents. */
  renderMessage?: (state: { invalid: boolean }) => ReactNode;
}
