/** Detect files without taking ownership of validation or reading their contents.
 * @param transfer - Clipboard or drag transfer.
 * @returns Whether the gesture contains or advertises files.
 */
export function hasChatTransferFiles(transfer: DataTransfer | null): boolean {
  return !!transfer && (transfer.files.length > 0 || Array.from(transfer.items).some(item => item.kind === 'file')
    || Array.from(transfer.types).includes('Files'));
}
