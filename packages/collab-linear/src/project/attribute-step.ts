import { Slice, type Node, type Schema } from "@quirekit/pm-model";
import { Step, StepMap, StepResult, type Mappable } from "@quirekit/pm-transform";

/**
 * Replaces a range with content of the same token structure that differs
 * only in node attributes and marks. Like attribute and mark steps it moves
 * no position, so its map is the identity; unlike them it changes any number
 * of nodes in one step, which keeps a document-wide formatting change linear
 * in the document size instead of copying large parents once per node.
 */
export class AttributeStep extends Step {
  /**
   * Creates the step.
   *
   * @param from - Range start.
   * @param to - Range end.
   * @param slice - Replacement with the same structure as the range.
   */
  constructor(readonly from: number, readonly to: number, readonly slice: Slice) {
    super();
  }

  /**
   * Applies the replacement.
   *
   * @param doc - Document.
   * @returns Result; fails when the range holds different structure.
   */
  apply(doc: Node): StepResult {
    if (this.to > doc.content.size || this.slice.size !== this.to - this.from) return StepResult.fail("Attribute step does not fit");
    return StepResult.fromReplace(doc, this.from, this.to, this.slice);
  }

  /** @returns The identity map: no position moves. */
  getMap(): StepMap {
    return StepMap.empty;
  }

  /**
   * Builds the step restoring the previous attributes and marks.
   *
   * @param doc - Document before the step.
   * @returns Inverse step.
   */
  invert(doc: Node): Step {
    return new AttributeStep(this.from, this.to, doc.slice(this.from, this.to));
  }

  /**
   * Maps the step; any change of the range's size or content boundary drops it.
   *
   * @param mapping - Mapping.
   * @returns Mapped step, or null.
   */
  map(mapping: Mappable): Step | null {
    const from = mapping.mapResult(this.from, 1);
    const to = mapping.mapResult(this.to, -1);
    if (from.deleted || to.deleted || to.pos - from.pos !== this.to - this.from) return null;
    return new AttributeStep(from.pos, to.pos, this.slice);
  }

  /** @returns JSON form. */
  toJSON(): unknown {
    return { stepType: "collabLinearAttributes", from: this.from, to: this.to, slice: this.slice.toJSON() };
  }

  /**
   * Restores a step from JSON.
   *
   * @param schema - Schema.
   * @param json - JSON form.
   * @returns Step.
   */
  static fromJSON(schema: Schema, json: { from: number; to: number; slice: unknown }): AttributeStep {
    return new AttributeStep(json.from, json.to, Slice.fromJSON(schema, json.slice as Parameters<typeof Slice.fromJSON>[1]));
  }
}

// A module loaded twice (for example by hot reload) must not register the id twice.
try { Step.jsonID("collabLinearAttributes", AttributeStep); } catch { /* already registered */ }
