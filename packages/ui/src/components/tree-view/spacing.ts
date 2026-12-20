/**
 * Use the same pixel spacing for indentation, guide positions and disclosure gaps.
 * @param indent - Horizontal step per depth in pixels.
 * @param triggerGap - Space between the trigger and the label in pixels, including zero.
 * @returns Only provided dimensions, leaving density defaults intact.
 */
export function treeViewSpacing(indent?: number, triggerGap?: number) {
  return {
    ...(indent !== undefined && Number.isFinite(indent) && indent >= 0 && { "--qk-tree-view-indent": `${indent}px` }),
    ...(triggerGap !== undefined && Number.isFinite(triggerGap) && triggerGap >= 0 && { "--qk-tree-view-trigger-gap": `${triggerGap}px` }),
  };
}
