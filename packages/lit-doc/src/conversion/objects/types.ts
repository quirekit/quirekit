/** Embedded object that its displayed picture keeps editable. */
export interface EmbeddedObjectSource {
  /** Identity of the object inside the document. */
  id: number
  /** Program that created the object, such as `Equation.3`. */
  program: string
  /** Object as an independent container. */
  bytes: Uint8Array
}
