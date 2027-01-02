import type { EditorNoticeSource, EditorZoomMenu } from "@quirekit/editor-ui/workspace";

/** An editable filename. */
export interface EditorUIDocumentTitleProps {
  /** Current accepted filename. */ filename: string;
  /** Final suffix not shown while editing. */ extension?: string;
  /** Accessible input name. */ label: string;
  /** Display fallback. */ placeholder?: string;
  /** Editable length. */ maxLength?: number;
  /** Disable renaming. */ readOnly?: boolean;
  /** Request a change, subject to host validation. */ onRename?: (name: string) => void;
}

/** Product-owned entitlement badge. */
export interface EditorUINoticeOverlayProps {
  /** Shared product styling of the notice viewport. */ className?: string;
  /** Visibility authority. */ source: EditorNoticeSource;
  /** Visible localized notice. */ label: string;
  /** Badge destination. */ href: string;
  /** Link title. */ linkTitle: string;
  /** Badge customization. */ badgeClass?: string;
}

/** Product controls the actual zoom level. */
export interface EditorUIZoomControlProps extends EditorZoomMenu {
  /** Shared product layout for the group. */ className?: string;
  /** Accessible group label. */ label: string;
  /** Decrease. */ outLabel: string;
  /** Increase. */ inLabel: string;
  /** Fixed percent delta. */ step?: number;
  /** Select a mode or preset. */ onSelect?: (value: string | undefined) => void;
  /** User requested zoom. */ onZoom?: (percent: number) => void;
  /** Controlled menu. */ open?: boolean;
  /** Requested menu state. */ onOpenChange?: (open: boolean) => void;
}

/** Focus-preserving action in a selection-sensitive toolbar. */
export type EditorActionProps = Omit<import("@quirekit/ui-react").QuireIconButtonProps, "children" | "variant" | "onMouseDown"> & {
  icon: string; placement?: "top" | "bottom" | "left"; tooltip?: string; tooltipVisible?: boolean;
};

/** Accessible disclosure tied to an editor panel. */
export interface EditorSideToggleProps {
  /** Panel icon. */ icon: string;
  /** Accessible name. */ label: string;
  /** Active panel. */ active: boolean;
  /** Availability. */ disabled?: boolean;
  /** Title-bar layout. */ inline?: boolean;
  /** ID of the controlled panel. */ controls?: string;
  /** Toggle the panel. */ onToggle: () => void;
}

/** Navigable document bookmarks. */
export interface BookmarkListProps {
  /** Destinations in document order. */ entries: readonly { name: string; preview?: string }[];
  /** Navigation hint. */ goToLabel: string;
  /** Destructive action label. */ deleteLabel: string;
  /** Fallback for missing excerpts. */ emptyPreview: string;
  /** Prevent navigation and edits while busy. */ busy?: boolean;
  /** Hide destructive actions. */ readOnly?: boolean;
  /** Reveal in this document. */ onNavigate: (name: string) => void;
  /** Delete through the host transaction. */ onRemove?: (name: string) => void;
}

/** Menu commands and optional controlled trigger. */
export type EditorFileMenuProps = Pick<import("@quirekit/ui-react").QuireMenuProps,"open" | "onOpenChange" | "width"> & {
  label: string; backLabel?: string; onSelect: (value: string) => void;
  items: NonNullable<import("@quirekit/ui-react").QuireMenuProps["items"]>;
  /** Embedding setting of the editor. Commands the host adds join the menu and return to the host. */
  embedding?: Pick<import("@quirekit/editor-ui/workspace").ResolvedEditorEmbedding, "fileItems" | "onFileSelect"> | undefined;
  /** Size of the file icon requested by the surrounding title bar. */
  iconSize?: React.ComponentProps<typeof import("@quirekit/ui-react").QuireIcon>["size"];
  triggerProps?: Partial<React.ComponentProps<typeof import("@quirekit/ui-react").QuireIconButton>>;
};
/** Permission snapshot and intent callbacks for the current block. */
export type BlockActionsProps = import("@quirekit/editor-ui/controls").EditorUIBlockActionsProps & {
  onMove: (direction: -1 | 1) => void; onCopy: (cut: boolean) => void; onDelete: () => void;
};
/** The document owner controls filtering and the active insertion target. */
export type BlockInsertProps = {
  entries: readonly import("@quirekit/editor-ui/controls").EditorUIBlockEntry[]; english?: boolean;
  empty: boolean; query: string; onQueryChange: (value: string) => void; onSelect: (value: string) => void; children?: React.ReactNode;
};
/** The product arbitrates a short click versus a drag. */
export type BlockRailProps = import("@quirekit/editor-ui/controls").EditorUIBlockRailProps & {
  onInsert: () => void; onPress: React.PointerEventHandler<HTMLButtonElement>; onMenu: () => void;
};

/** Search draft events and transactional replacement requests. */
export type SearchPanelProps = import("@quirekit/editor-ui/controls").EditorUISearchPanelProps & {
  onChange:(draft:import("@quirekit/editor-ui/controls").EditorUISearchDraft)=>void;
  onOptionChange?:(draft:import("@quirekit/editor-ui/controls").EditorUISearchDraft)=>void;
  onSelect:(command:import("@quirekit/editor-ui/controls").EditorUISearchCommand)=>void;
  onReplaceAll:()=>void;
  /** Product-specific options shown below the shared ones, such as the fields to search. */
  extraOptions?:import("react").ReactNode;
};
