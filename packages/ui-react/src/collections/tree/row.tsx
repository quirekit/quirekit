import { TreeView } from "@ark-ui/react/tree-view";
import { treeCheckDisabled } from "@quirekit/ui/shared";
import { CheckboxMark } from "../../fields/choice/checkbox-mark";
import type { RowProps } from "./types";

/** @param props - Current node and stable indexing path. @returns A recursive Ark branch or leaf item. */
export function Row({ node, path, collection, settings }: RowProps) {
  return <TreeView.NodeProvider node={node} indexPath={path}>
    <TreeView.NodeContext>{state => {
      const { depth, isBranch, expanded, selected, focused, disabled, loading } = state;
      const render = isBranch ? settings.renderBranch : settings.renderItem;
      const label = render ? render({ node, indexPath: path, depth, isBranch, expanded, selected, focused, disabled, loading })
        : <span className="qk-tree-view__label">{node.label}</span>;
      const locked = settings.checkable && treeCheckDisabled(collection, node);
      const text = settings.checkable ? <TreeView.NodeCheckbox className="qk-tree-view__checkbox" aria-label={node.label}
        aria-disabled={locked || undefined} data-disabled={locked ? "" : undefined}
        onClickCapture={event => { if (locked) event.preventDefault(); }}>
        <CheckboxMark checked={state.checked} size="sm" data-disabled={locked ? "" : undefined} />{label}
      </TreeView.NodeCheckbox> : label;
      if (!isBranch) return <TreeView.Item className="group qk-tree-view__item">
        <span className="qk-tree-view__item-spacer" aria-hidden="true" />
        <TreeView.ItemText className="qk-tree-view__node-text">{text}</TreeView.ItemText>
      </TreeView.Item>;
      return <TreeView.Branch className="qk-tree-view__branch" aria-label={node.label}>
        <TreeView.BranchControl className="group qk-tree-view__branch-control" aria-label={node.label}>
          <TreeView.BranchTrigger className="qk-tree-view__branch-trigger" aria-label={node.label} aria-expanded={expanded}>
            <TreeView.BranchIndicator className="qk-tree-view__branch-indicator">
              <svg className="qk-tree-view__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
            </TreeView.BranchIndicator>
          </TreeView.BranchTrigger>
          <TreeView.BranchText className="qk-tree-view__node-text">{text}</TreeView.BranchText>
          {loading && <span className="qk-tree-view__loading" aria-hidden="true" />}
        </TreeView.BranchControl>
        <TreeView.BranchContent className="qk-tree-view__branch-content">
          <TreeView.BranchIndentGuide className="qk-tree-view__indent-guide" />
          {collection.getNodeChildren(node).map((child, index) => <Row key={child.id} node={child}
            path={[...path, index]} collection={collection} settings={settings} />)}
        </TreeView.BranchContent>
      </TreeView.Branch>;
    }}</TreeView.NodeContext>
  </TreeView.NodeProvider>;
}
