import { NodeProp, Tree, type TreeBuffer } from "@lezer/common";

/**
 * How far past its own end a block's parse read, in characters and including the line
 * break of the last line read. Absent when the parse read no further than the line after
 * the block, which fragment reuse already requires to be unchanged.
 */
export const blockReach = new NodeProp<number>({ perNode: true });

/**
 * Finds the reach a balancing group inherits from the blocks it holds.
 * @param children - Grouped blocks.
 * @param positions - Their starts, relative to the group.
 * @param length - Group length.
 * @returns Characters read past the group's end, or 0 when nothing is recorded.
 */
export function groupReach(children: readonly (Tree | TreeBuffer)[], positions: readonly number[], length: number): number {
  let reach = 0;
  for (let index = 0; index < children.length; index++) {
    const child = children[index]!, own = child instanceof Tree ? child.prop(blockReach) : undefined;
    if (own) reach = Math.max(reach, positions[index]! + child.length + own - length);
  }
  return reach;
}
