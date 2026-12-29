import type { ColorPickerRootProps } from "@ark-ui/react/color-picker";
import type { QuireKitColorPickerProps, QuireKitColorPickerSheetProps } from "@quirekit/ui/shared";
import type { ComponentPropsWithRef, ReactElement, ReactNode } from "react";

type OptionalColorOptions = { [K in keyof QuireKitColorPickerProps]?: QuireKitColorPickerProps[K] | undefined };

/** Controlled bottom sheet for a color picker or a host-owned color draft. */
export interface QuireColorPickerSheetProps extends QuireKitColorPickerSheetProps {
  /** Active color page. */
  children: ReactNode;
  /** Optional fixed actions for confirming a draft. */
  footer?: ReactNode;
  /** Return to presets without closing. */
  onBack: () => void;
  /** Request dismissal from either page. */
  onOpenChange: (open: boolean) => void;
  /** The physical sheet has exited. */
  onExitComplete?: () => void;
}

/** String boundary around the Ark color model. */
export interface QuireColorPickerRootProps extends Pick<ColorPickerRootProps, "children" | "format" | "defaultFormat" | "closeOnSelect" | "readOnly" | "inline" | "id" | "className">, Pick<ComponentPropsWithRef<"div">, "ref">, Pick<QuireKitColorPickerProps, "name" | "disabled" | "placement" | "defaultValue" | "defaultOpen" | "open"> {
  /** Controlled CSS color. */
  value?: string;
  /** Normalized hex or hex with alpha during editing. */
  onValueChange?: (color: string) => void;
  /** Final color after continuous input. */
  onValueChangeEnd?: (color: string) => void;
  /** Requested panel visibility. */
  onOpenChange?: (open: boolean) => void;
}

/** Document presets within a color root. */
export interface QuireColorPaletteProps extends Pick<OptionalColorOptions, "colors" | "recentColors" | "resetLabel" | "allowReset" | "showMore" | "resetActive">, Omit<ComponentPropsWithRef<"section">, "onReset"> {
  /** Show just the preset row in an inline surface. */
  swatchesOnly?: boolean;
  /** Accessible name of a preset, defaulting to its color. */
  swatchLabel?: (color: string) => string;
  /** Dismiss the parent after choosing a swatch. */
  closeOnCommit?: boolean;
  /** Explicit selection, including a reselected color. */
  onCommit?: (color: string) => void;
  /** Clear document color semantics. */
  onReset?: () => void;
  /** Request precise input. */
  onMore?: () => void;
  /** Custom precision trigger. */
  renderMore?: (disabled: boolean) => ReactNode;
}

/** Channel editor within a color root. */
export interface QuireColorEditorProps extends Pick<OptionalColorOptions, "label" | "showAlpha" | "showEyedropper" | "inputFormats" | "defaultInputFormat" | "formatContentAttributes"> {
  /** Host layout shared with the palette when switching views. */
  className?: string | undefined;
  /** Host actions beside the return control, such as committing a color draft. */
  headerActions?: ReactNode;
  /** Show a return action. */
  showBack?: boolean;
  /** Return to presets. */
  onBack?: () => void;
}

/** Composed picker with independent reset and color state. */
export interface QuireColorPickerProps extends Omit<QuireKitColorPickerProps, "modelValue">, Pick<QuireColorPickerRootProps, "value" | "onValueChange" | "onValueChangeEnd" | "onOpenChange" | "ref" | "id" | "className">, Pick<QuireColorPaletteProps, "onCommit" | "onReset"> {
  /** Update the independent no-color flag. */
  onResetActiveChange?: (active: boolean) => void;
  /** A disclosure that already owns the color machine trigger, such as a toolbar split button. */
  boundTrigger?: ReactElement;
  /** Focusable opening control wrapped in a single picker trigger. */
  renderTrigger?: (state: { reset: boolean; value: string }) => ReactElement;
}
