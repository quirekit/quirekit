/** A bounded central-directory entry with a verified, non-overlapping file interval. */
export interface Member {
  /** OPC path as stored. */
  readonly path: string;
  /** Offset of the local file header. */
  readonly start: number;
  /** Start of the next header or directory. */
  readonly end: number;
  /** ZIP general flags. */
  readonly flags: number;
  /** Whether data uses raw DEFLATE. */
  readonly method: number;
  /** CRC32 of the expanded bytes. */
  readonly checksum: number;
  /** Compressed length. */
  readonly size: number;
  /** Expected expanded length. */
  readonly length: number;
}
