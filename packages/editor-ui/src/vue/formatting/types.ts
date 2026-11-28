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
 /** Allows numeric/custom family values when admitted by the command owner. */ readonly allowCustomValue?: boolean | undefined;
}
/** Shared split-color button inputs; document semantics stay in the caller. */
export interface EditorUIColorButtonProps {
 /** Public Toolbar scope. */ readonly scope: QuireKitToolbarRendererScope;
 /** Disclosure accessible label. */ readonly disclosureLabel: string;
 /** Current picker draft. */ readonly color: string;
 /** Direct color absent. */ readonly resetActive: boolean;
 /** Recently committed palette. */ readonly recentColors: readonly string[];
 /** Primitive palette/copy options shared by the feature. */ readonly pickerProps?: Record<string, unknown> | undefined;
 /** Brush toggle state. */ readonly actionState?: Record<string, unknown> | undefined;
}
