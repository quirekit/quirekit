import type { QuireComboboxProps, QuireKitComboboxItem, QuireKitToolbarRendererScope, QuireSelectProps, QuireToolbarSplitButtonProps } from "@quirekit/ui-react";

/** Font resource and optional availability marker. */
export interface EditorUIFontOption extends QuireKitComboboxItem {
  /** Preview family. */ family?: string;
  /** Unavailable resource explanation. */ availabilityMessage?: string;
}

/** Searchable font resource editor. */
export interface EditorUIFontInputProps extends Pick<QuireComboboxProps, "label" | "value" | "open" | "onOpenChange" | "disabled" | "placeholder" | "contentProps" | "allowCustomValue"> {
  /** Product font resources. */ options: readonly EditorUIFontOption[];
  /** Font discovery in progress. */ busy?: boolean;
  /** New family or size identifier. */ onSelect?: (value: string | undefined) => void;
}

/** Toolbar variant of the font field. */
export interface EditorUIFontFieldProps extends EditorUIFontInputProps {
  /** Shared overflow and popup owner. */ scope: QuireKitToolbarRendererScope;
  /** Controls preview and intrinsic width. */ kind: "family" | "size";
  /** Mixed or inherited value. */ formatState?: string;
  /** Resource collection empty state. */ emptyLabel?: string;
  /** Product selector. */ controlClass?: string;
  /** Trigger width for a crowded toolbar; the list keeps its own. */ width?: string;
}

/** Selection in canonical point units. */
export interface EditorUIFontSizeFieldProps extends Omit<EditorUIFontFieldProps, "kind" | "options" | "value" | "onSelect"> {
  /** Language for named sizes. */ locale: "zh-CN" | "en";
  /** Mixed or inherited sizes are null. */ points: number | null;
  /** Validated size in points. */ onSelect: (points: number) => void;
}

/** Host style identities and optional preview. */
export interface EditorUIStyleFieldProps extends Pick<QuireSelectProps, "value" | "items" | "placeholder" | "contentProps" | "renderItem"> {
  /** Toolbar placement. */ scope: QuireKitToolbarRendererScope;
  /** Selected style identity. */ onSelect: (value: string | undefined) => void;
}

export type LineSpacing = import("@quirekit/editor-ui/formatting").EditorLineSpacingMultiple;
export type EditorUnderline = keyof typeof import("@quirekit/editor-ui/formatting").editorUnderlineStyleLabels;
export type EditorLinkDraft = import("@quirekit/editor-ui/formatting").EditorLinkDraft;

/** A product supplies the edit command and retains the target. */
export interface EditorChoiceProps<T> {
  /** Active value in the document. */ value?: T;
  /** Block writes on a stale selection. */ disabled?: boolean;
  /** Commit a single item. */ onSelect: (value: T) => void;
}

/** Controlled link destination. */
export interface EditorLinkFormProps {
  /** Product language when not inherited from the host. */ locale?: "en" | "zh-CN";
  /** Display names for generated bookmark keys. */ bookmarkLabels?: Readonly<Record<string, string>>;
  /** Whether the editable link label is shown. */ showText?: boolean;
  /** Preserve complex labels when only the address can change. */ textReadOnly?: boolean;
  /** Maximum length for plain text labels. */ textMaxLength?: number;
  /** Prefix for host-managed focus targets. */ idPrefix?: string;
  /** Host selector for document destinations. */ documentField?: string;
  /** Host class used on the segmented control. */ modeClass?: string;
  /** Whether the host rejected the typed address. */ addressInvalid?: boolean;
  /** Optional host feedback above the target choices. */ feedback?: import("react").ReactNode;
  /** Host attributes retained when destination choices are portalled outside the form. */
  popupAttributes?: Record<`data-${string}`, string>;
  /** Current link. */ value: EditorLinkDraft;
  /** Published bookmarks. */ bookmarks: readonly string[];
  /** Omit to disable document navigation. */ headings?: readonly { value: string; label: string }[];
  /** Lock all controls. */ disabled?: boolean;
  /** Update draft only. */ onChange: (value: EditorLinkDraft) => void;
  /** Standalone submit. Omit when the parent dialog owns validation and its footer. */ onSubmit?: (value: EditorLinkDraft) => void;
}

/** Product-owned metadata with localizable input rows and staged changes. */
export interface EditorUIDocumentPropertiesProps<Key extends string> {
  /** Host-specific spacing on the same form root. */ className?:string;
  /** Available properties in display order. */ fields: readonly { name: Key; label: string; rows?: number; placeholder?: string }[];
  /** Pending edits. */ draft: Readonly<Record<Key, string>>;
  /** Block edits. */ readOnly: boolean;
  /** Can reload accepted data. */ canReset: boolean;
  /** Validated by the host. */ canApply: boolean;
  /** Status feedback. */ notice?: string;
  /** Description preceding the fields. */ hint?: string;
  /** Side effects of save. */ note?: string;
  /** Reset button. */ resetLabel: string;
  /** Apply button. */ applyLabel: string;
  /** Update one field. */ onChange: (name: Key, value: string) => void;
  /** Reload. */ onReset: () => void;
  /** Commit. */ onApply: () => void;
}

/** Controlled color session attached to a toolbar or an inspector. */
export type EditorColorButtonProps = Omit<import("@quirekit/ui-react").QuireColorPickerProps,
  "label" | "value" | "defaultValue" | "onValueChange" | "onCommit" | "onReset"> & {
  label: string; color: string; scope?: QuireKitToolbarRendererScope;
  onPreview?: (value: string) => void; onCommit: (value: string | null) => void;
};

/** Separate repeat and picker triggers. */
export type EditorColorSplitProps = EditorColorButtonProps & Pick<QuireToolbarSplitButtonProps,
  "pressed" | "actionTooltip"> & {
    /** Data attributes for the split control and its disclosure, respectively. */
    rootAttributes?: Record<`data-${string}`, string>;
    triggerAttributes?: Record<`data-${string}`, string>;
    disclosureLabel?: string;
    actionLabel: string; icon: string; empty?: boolean; accentColor?: string; onAction: () => void };

/** Inline picker inside a host-owned menu. */
export type EditorColorMenuProps = Pick<EditorColorButtonProps, "color" | "resetActive" | "showMore" | "disabled" | "colors" |
  "recentColors" | "onCommit" | "formatContentAttributes"> & {
  resetLabel: string; applyLabel: string;
  /** Host styles on both screens. */ contentClass?: string;
  /** Confirmation action inside the precise editor. */ actionsClass?: string;
};

/** Controlled list gallery actions. */
export type EditorListGalleryProps = {
  /** Product-specific hooks on the shared gallery container. */
  className?: string;
  label:string; items:readonly import("@quirekit/editor-ui/formatting").EditorListPresetItem[];
  scopes:readonly import("@quirekit/editor-ui/formatting").EditorListPresetScope[]; selected?:string | null;
  actions?:readonly import("@quirekit/editor-ui/formatting").EditorListAction[]; children?:React.ReactNode;
  onSelect:(value:string)=>void; onAction?:(key:import("@quirekit/editor-ui/formatting").EditorListAction["key"])=>void;
};
/** Rule choices use canonical preset ids. */
export type RuleGalleryProps = {label:string; labels:Readonly<Record<string,string>>; disabled?:boolean; onSelect:(id:string)=>void};
type PresetName = import("@quirekit/drawing-geometry").DrawingPresetName;
/** Allowed shapes and the owner's preview callbacks. */
export type ShapeGalleryProps = {children?: React.ReactNode; label:string; className?:string; locale?:string; presets?:readonly PresetName[]; onSelect:(id:PresetName)=>void; onHighlight?:(id:PresetName|null)=>void};
/** The product owns validation and commits physical centimetres. */
export type PaperProps = {
  /** Scope selector placed before the preset gallery. */ header?: React.ReactNode;
  /** Commands to the left of the custom-size confirmation. */ footer?: React.ReactNode;
  /** Optional product-specific validation or conversion status. */ status?: React.ReactNode;
  /** Restrict only exact dimensions while keeping paper presets available. */
  customDisabled?: boolean;
  label:string; items:readonly {value:string;label:string;description:string;width:number;height:number}[];
  active:string|null; formClass?:string; draft:{width:number;height:number}; disabled?:boolean; canApply:boolean;
  heading:string; widthLabel:string; heightLabel:string; applyLabel:string; onSelect:(value:string)=>void;
  onChange:(field:"width"|"height",cm:number)=>void; onApply:()=>void;
};
/** Paper fill and opaque custom color draft. */
export type PageBackgroundProps = {
  /** Shared product menu classes. */ className?: string;
  /** A sheet already provides a visible title and benefits from a compact swatch grid. */
  compact?: boolean;
  current:string|null; items:readonly {value:string;label:string}[]; label:string; clearLabel:string; customLabel:string; applyLabel:string;
  draft:string; onDraftChange:(color:string)=>void; onSelect:(value:string|null)=>void; onApply:()=>void;
};
type GridChoices = React.ComponentProps<typeof import("@quirekit/ui-react").QuireSelect>["items"];
/** Draft grid and permitted section scopes. */
export type DocumentGridProps = {
  /** Shared product menu classes. */ className?: string;
  /** Attributes carried to portalled selectors to keep the document selection active. */
  contentProps?: React.HTMLAttributes<HTMLDivElement>;
  /** Scope options; omit them when the product asks for the scope itself. */ scopes?:GridChoices;
  modes:GridChoices; scope:"section"|"document"; mode:string; lines:number|null; characters:number|null;
  characterGrid:boolean; valid:boolean; unsupported:boolean; error:boolean;
  /** Product copy; the scope label goes with the scope options. */
  labels: {scope?:string} & Record<"mode"|"rows"|"characters"|"all"|"description"|"columns"|"error"|"cancel"|"apply", string>;
  onMode:(mode:string)=>void; onCount:(field:"lines"|"characters",count:number|null)=>void;
  onScopeChange?:(scope:"section"|"document")=>void; onApply:()=>void; onCancel:()=>void;
};

/** Inputs for a symbol gallery owned by a toolbar or an editor dialog. */
export interface EditorSymbolPickerProps extends EditorChoiceProps<string> {
  /** Accessible panel name. */ label?: string;
  /** Explicit editor language. */ locale?: "en" | "zh-CN";
  /** Registered symbol sets in display order. */ groups?: readonly import("@quirekit/editor-ui/formatting").EditorSymbolGroup[];
  /** Failure for the last insertion attempt. */ error?: string;
  /** Return to the owning control on Escape. */ onClose?: () => void;
}
