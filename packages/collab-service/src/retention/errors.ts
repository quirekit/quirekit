/** An explicit permanent incarnation cutover; originals remain recoverable locally. */
export class IncarnationExpiredError extends Error {
  /** Creates a stable rejection without exposing stored identity or document data. */
  constructor() { super("incarnation-expired"); this.name = "IncarnationExpiredError"; }
}
