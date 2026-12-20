import type {
  QuireKitTransferChangeDetails, QuireKitTransferItem, QuireKitTransferItemSlotProps,
  QuireKitTransferProps, QuireKitTransferSide
} from "@quirekit/ui/shared";
import type { AriaAttributes, InvalidEvent, ReactNode, Ref } from "react";
import type { ChoiceModel } from "../../fields/choice/types";

/** Keyboard focus entry for the source and target panels. */
export interface QuireTransferHandle {
  /** Focus the requested list without scrolling its surrounding surface. */
  focus: (side?: QuireKitTransferSide) => void;
}

/** Transfer keys between source and target lists, independently of temporary row selection. */
export interface QuireTransferProps extends Omit<QuireKitTransferProps, "modelValue" | "defaultValue">, ChoiceModel, AriaAttributes {
  /** Panel focus API. */
  ref?: Ref<QuireTransferHandle>;
  /** Direction and successfully moved values. */
  onChange?: (details: QuireKitTransferChangeDetails) => void;
  /** Native required validation. */
  onInvalid?: (event: InvalidEvent<HTMLInputElement>) => void;
  /** Custom row contents for both lists. */
  renderItem?: (state: QuireKitTransferItemSlotProps) => ReactNode;
}

/** One list and its local search and temporary selection model. */
export interface PanelProps extends Pick<QuireTransferProps, "searchable" | "density" | "renderItem"> {
  /** Membership side. */
  side: QuireKitTransferSide;
  /** All known rows on this side. */
  items: readonly QuireKitTransferItem[];
  /** Effective accessible name. */
  label: string;
  /** Block activation. */
  disabled: boolean;
  /** Unknown target values retained by the model. */
  unavailable?: number;
  /** Pending rows for the next move. */
  selected: string[];
  /** Replace the pending rows. */
  select: (value: string[]) => void;
}
