const signature = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]

/** @param bytes - Complete input. @returns Whether the file starts with the CFB signature. */
export function hasCompoundSignature(bytes: Uint8Array): boolean {
  return signature.every((value, index) => bytes[index] === value)
}
