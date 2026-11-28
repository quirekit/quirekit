/** Failure to read or safely modify a preserved OFD source. */
export class OFDSourceError extends Error {
  /**
   * Creates a source failure with stable context.
   * @param message - Explanation suitable for a caller diagnostic.
   */
  constructor(message: string) {
    super(message);
    this.name = "OFDSourceError";
  }
}
