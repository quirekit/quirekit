import type { TreeCollection } from "@ark-ui/react/tree-view";
import type {
  QuireKitTreeNode, QuireKitTreeViewExpandedChangeDetails, QuireKitTreeViewLoadChildren,
  QuireKitTreeViewLoadErrorDetails, QuireKitTreeViewNodeSlotProps, QuireKitTreeViewSelectionAppearance,
  QuireKitTreeViewSelectionChangeDetails, QuireKitTreeViewSelectionMode
} from "@quirekit/ui/shared";
import type { PointerEventHandler, ReactNode } from "react";

/** Hierarchical navigation, selection, recursive checking and lazy child loading. */
export interface QuireTreeViewProps {
  /** Accessible tree name. */
  label: string;
  /** Root nodes in render order. */
  nodes: readonly QuireKitTreeNode[];
  /** Render cascading checkboxes. */
  checkable?: boolean;
  /** Controlled checked nodes. */
  checkedValue?: readonly string[];
  /** Initially checked nodes. */
  defaultCheckedValue?: readonly string[];
  /** Requested checkbox selection. */
  onCheckedValueChange?: (value: string[]) => void;
  /** Controlled expanded nodes. */
  expandedValue?: readonly string[];
  /** Initially expanded nodes. */
  defaultExpandedValue?: readonly string[];
  /** Requested branch expansion. */
  onExpandedValueChange?: (value: string[]) => void;
  /** Expanded nodes and focus information. */
  onExpandedChange?: (details: QuireKitTreeViewExpandedChangeDetails) => void;
  /** Controlled selected nodes. */
  selectedValue?: readonly string[];
  /** Initially selected nodes. */
  defaultSelectedValue?: readonly string[];
  /** Requested selection. */
  onSelectedValueChange?: (value: string[]) => void;
  /** Selected nodes and focus information. */
  onSelectionChange?: (details: QuireKitTreeViewSelectionChangeDetails) => void;
  /** Row activation including reactivating the selected node. */
  onNodeActivate?: (node: QuireKitTreeNode) => void;
  /** Pointer presses on the tree root, for hosts that retain input focus until activation. */
  onPointerDown?: PointerEventHandler<HTMLDivElement>;
  /** Single or multiple row selection. */
  selectionMode?: QuireKitTreeViewSelectionMode;
  /** Highlight a row or only its text. */
  selectionAppearance?: QuireKitTreeViewSelectionAppearance;
  /** Paint branch guides. */
  showIndentGuides?: boolean;
  /** Horizontal step per level, in pixels. */
  indent?: number;
  /** Gap between the disclosure and label, in pixels. */
  triggerGap?: number;
  /** Also expand a branch when activating its label. */
  expandOnClick?: boolean;
  /** Move keyboard focus by typing. */
  typeahead?: boolean;
  /** On-demand child provider receiving a cancellation signal. */
  loadChildren?: QuireKitTreeViewLoadChildren;
  /** Replacement top-level nodes after successful loading. */
  onLoadChildrenComplete?: (nodes: readonly QuireKitTreeNode[]) => void;
  /** Errors scoped to affected nodes. */
  onLoadChildrenError?: (details: readonly QuireKitTreeViewLoadErrorDetails[]) => void;
  /** Defer child rendering until initial expansion. */
  lazyMount?: boolean;
  /** Remove children after collapse. */
  unmountOnExit?: boolean;
  /** Custom branch label. */
  renderBranch?: (props: QuireKitTreeViewNodeSlotProps) => ReactNode;
  /** Custom leaf label. */
  renderItem?: (props: QuireKitTreeViewNodeSlotProps) => ReactNode;
  /** Extra root classes. */
  className?: string;
}

/** Current row coordinates in the latest accepted tree collection. */
export interface RowProps {
  /** Current item or branch. */
  node: QuireKitTreeNode;
  /** Position in this collection. */
  path: number[];
  /** Ark collection, including loaded nodes. */
  collection: TreeCollection<QuireKitTreeNode>;
  /** Rendering policy for the entire tree. */
  settings: QuireTreeViewProps;
}
