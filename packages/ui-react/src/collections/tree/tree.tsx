import { TreeView, createTreeCollection, type TreeCollection } from "@ark-ui/react/tree-view";
import { restrictTreeChecks, treeActivation, treeViewSpacing, treeCollectionOptions, type QuireKitTreeNode } from "@quirekit/ui/shared";
import { useMemo, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { cx } from "../../shared/classes";
import { Row } from "./row";
import type { QuireTreeViewProps } from "./types";

/** @param props - Node collection and controlled state channels. @returns A keyboard-navigable tree. */
export function QuireTreeView(props: QuireTreeViewProps) {
  const { label, nodes, checkable = false, checkedValue, defaultCheckedValue = [], selectedValue, defaultSelectedValue = [],
    expandedValue, defaultExpandedValue = [], selectionMode = "single", selectionAppearance = "background", showIndentGuides = true,
    expandOnClick = false, typeahead = true, lazyMount = false, unmountOnExit = false, loadChildren, className } = props;
  const source = useMemo(() => {
    const tree = createTreeCollection<QuireKitTreeNode>(treeCollectionOptions(nodes, label));
    if (checkable) restrictTreeChecks(tree);
    return tree;
  }, [nodes, label, checkable]);
  const [loaded, setLoaded] = useState<{ source: typeof source; tree: TreeCollection<QuireKitTreeNode> }>();
  // A pending async load may complete after the owner replaces the source hierarchy.
  const collection = loaded?.source === source ? loaded.tree : source;

  /** @param event - Plain row activation, independent of whether selection changed. */
  function activate(event: MouseEvent | KeyboardEvent) {
    const id = treeActivation(event.nativeEvent, event.currentTarget, checkable);
    const node = id && collection.findNode(id);
    if (node) props.onNodeActivate?.(node);
  }
  /** @param event - Space on a checkable row must trigger the checkbox instead of selecting the row. */
  function check(event: KeyboardEvent) {
    if (!checkable || event.key !== " " || event.altKey || event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
    const item = event.target as HTMLElement;
    if (item.getAttribute("role") !== "treeitem" || item.hasAttribute("data-disabled")) return;
    event.preventDefault();
    event.stopPropagation();
    item.querySelector<HTMLElement>('[data-part="node-checkbox"]')?.click();
  }

  return <TreeView.Root collection={collection} selectionMode={selectionMode} expandOnClick={expandOnClick}
    typeahead={typeahead} lazyMount={lazyMount} unmountOnExit={unmountOnExit} onClickCapture={activate} onPointerDown={props.onPointerDown}
    onKeyDownCapture={check} onKeyDown={activate} checkedValue={checkedValue && [...checkedValue]} defaultCheckedValue={[...defaultCheckedValue]}
    expandedValue={expandedValue && [...expandedValue]} defaultExpandedValue={[...defaultExpandedValue]}
    selectedValue={selectedValue && [...selectedValue]} defaultSelectedValue={[...defaultSelectedValue]}
    style={treeViewSpacing(props.indent, props.triggerGap) as CSSProperties}
    className={cx("qk-tree-view", "qk-tree-view--selection-" + selectionAppearance, !showIndentGuides && "qk-tree-view--hide-guides", className)}
    onCheckedChange={details => props.onCheckedValueChange?.(details.checkedValue)}
    onExpandedChange={({ expandedValue, focusedValue }) => {
      props.onExpandedValueChange?.(expandedValue);
      props.onExpandedChange?.({ expandedValue, focusedValue });
    }} onSelectionChange={({ selectedValue, focusedValue }) => {
      props.onSelectedValueChange?.(selectedValue);
      props.onSelectionChange?.({ selectedValue, focusedValue });
    }} loadChildren={loadChildren && (async details => [...await loadChildren(details.node, details.signal)])}
    onLoadChildrenComplete={({ collection: tree }) => {
      if (checkable) restrictTreeChecks(tree);
      setLoaded({ source, tree });
      props.onLoadChildrenComplete?.(tree.getNodeChildren(tree.rootNode));
    }} onLoadChildrenError={details => props.onLoadChildrenError?.(details.nodes.map(({ node, error }) => ({ node, error })))}>
    <TreeView.Label className="qk-tree-view__root-label">{label}</TreeView.Label>
    <TreeView.Tree aria-label={label} className="qk-tree-view__tree">
      {collection.getNodeChildren(collection.rootNode).map((node, index) =>
        <Row key={node.id} node={node} path={[index]} collection={collection} settings={props} />)}
    </TreeView.Tree>
  </TreeView.Root>;
}
