import type { QuireKitToolbarRendererScope } from "@quirekit/ui/vue";
import type { QuireKitComboboxItem, QuireKitSelectItem } from "@quirekit/ui";

/** Model-independent paragraph style field; the host supplies preview content and style semantics. */
export interface EditorUIStyleFieldProps {
 /** Public toolbar ownership and execution. */ readonly scope: QuireKitToolbarRendererScope;
 /** Product-owned style inventory. */ readonly items: readonly QuireKitSelectItem[];
 /** Current style identity, or null for a mixed selection. */ readonly value: string | null;
 /** Mixed or unset label. */ readonly placeholder: string;
 /** Public popup attributes, including the input ownership marker. */ readonly contentProps?: Record<string, unknown> | undefined;
}

/** Searchable document-font choice with an optional CSS preview family. */
export interface EditorUIFontSettingItem extends QuireKitComboboxItem {
 /** Logical family used only for option preview. */ readonly family?: string | undefined;
}
/** Model-independent font setting shared by editor inspectors. */
export interface EditorUIFontInputProps {
 /** Visible script-slot label. */ readonly label: string;
 /** Current canonical font identity. */ readonly value: string | null;
 /** Searchable, product-owned resource choices. */ readonly options: readonly EditorUIFontSettingItem[];
 /** Inherited or mixed-state copy. */ readonly placeholder?: string | undefined;
 /** Controlled popup state when the caller owns it. */ readonly open?: boolean | undefined;
 /** Admit host-defined family names. */ readonly allowCustomValue?: boolean | undefined;
 /** Whether the owning editor can accept a change. */ readonly disabled?: boolean | undefined;
 /** Resource-loading indicator for this slot. */ readonly busy?: boolean | undefined;
 /** Public popup options for the host's input ownership boundary. */ readonly contentProps?: Record<string, unknown> | undefined;
}
/** One font choice with an optional resource availability hint. */
export interface EditorUIFontOption {
 /** Stable identity. */ readonly value: string;
 /** Visible family name. */ readonly label: string;
 /** CSS preview family. */ readonly family?: string | undefined;
 /** Resource availability. */ readonly availabilityMessage?: string | undefined;
 /** Optional resource collection displayed by the shared picker. */ readonly group?: string;
}
/** Presentation-only input shared by Classic and continuous-flow font fields. */
export interface EditorUIFontFieldProps {
 /** Public Toolbar control scope. */ readonly scope: QuireKitToolbarRendererScope;
 /** Family or point-size field. */ readonly kind: "family" | "size";
 /** Complete accessible field label. */ readonly label: string;
 /** Current option. */ readonly value: string | null;
 /** Empty or mixed-state label. */ readonly placeholder: string;
 /** Shared options. */ readonly options: readonly EditorUIFontOption[];
 /** Whether the resolved value is uniform, inherited or mixed. */ readonly formatState?: string | undefined;
 /** Async resource installation. */ readonly busy?: boolean | undefined;
 /** Product popup attributes. */ readonly contentProps?: Record<string, unknown> | undefined;
 /** Product control selector retained across extraction. */ readonly controlClass?: string | undefined;
 /** Product-specific empty resource message. */ readonly emptyLabel?: string | undefined;
 /** Trigger width for a crowded toolbar; the list keeps its own. */ readonly width?: string | undefined;
 /** Allows numeric/custom family values when admitted by the command owner. */ readonly allowCustomValue?: boolean | undefined;
}
/** Product-owned color value and optional palette customizations. */
interface ColorControlProps {
 /** Disclosure accessible label. */ readonly disclosureLabel: string;
 /** Current picker draft. */ readonly color: string;
 /** Direct color absent. */ readonly resetActive: boolean;
 /** Recently committed palette. */ readonly recentColors?: readonly string[] | undefined;
 /** Primitive palette/copy options shared by the feature. */ readonly pickerProps?: Record<string, unknown> | undefined;
 /** Brush toggle state. */ readonly actionState?: Record<string, unknown> | undefined;
 /** Name for the picker when it differs from its trigger. */ readonly pickerLabel?: string;
 /** Accessible name of the primary action. */ readonly actionLabel?: string;
 /** Override the artwork of the parent toolbar entry. */ readonly icon?: string | undefined;
 /** Committed icon color, independent of the current draft. */ readonly accentColor?: string | undefined;
 /** Whether to display the no-paint marker. */ readonly empty?: boolean | undefined;
}

/** Toolbar adapter for the shared split-color button. */
export interface EditorUIColorButtonProps extends ColorControlProps {
 /** Public Toolbar scope. */ readonly scope: QuireKitToolbarRendererScope;
 /** Localized label when different from the parent entry. */ readonly label?: string;
}

/** Color button controlled by an editor that owns its own popup. */
export interface EditorUIColorSplitButtonProps extends ColorControlProps {
 /** Localized group label. */ readonly label: string;
 /** Whether the picker is open. */ readonly open: boolean;
 /** Effective command availability. */ readonly disabled: boolean;
 /** Attributes used for restoring focus and recognizing the toolbar target. */
 readonly triggerAttributes?: Record<string, unknown> | undefined;
}
