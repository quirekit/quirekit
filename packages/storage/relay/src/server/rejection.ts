/** A request the relay refuses to pass on. */
export class RelayRejection extends Error {
  /** HTTP status of the answer. */
  readonly status: number;

  /**
   * @param status - HTTP status of the answer.
   * @param message - Explanation without secrets.
   */
  constructor(status: number, message: string) {
    super(message);
    this.name = "RelayRejection";
    this.status = status;
  }
}
