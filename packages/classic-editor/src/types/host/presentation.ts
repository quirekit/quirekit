/** A renderer can register its own component and reactive source types without loading them in server code. */
export interface ClassicEditorPresentation<Value> {
  /** A plain input is supported by every host. */
  readonly value: Value;
}
