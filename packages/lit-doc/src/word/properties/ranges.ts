/**
 * Checks the section and table property number ranges processed by Word 2007 and later.
 * Callers validate the containing group and decode the complete operand before skipping it.
 * @param opcode - Full property modifier, including family and operand size.
 * @param group - Owner currently interpreting the decoded list.
 * @returns Whether Word skips this property number within that family.
 */
export function outsideWordPropertyRange(opcode: number, group: 4 | 5): boolean {
  if ((opcode >>> 10 & 7) !== group) return false
  const number = opcode & 0x1ff
  return group === 4 ? number > 0x44 : number > 0x90 || (number > 0x42 && number < 0x60)
}
