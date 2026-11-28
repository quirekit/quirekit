import type { DeltaBuilder } from "../delta/builder";
import { sameValue } from "../tokens/decode";
import { TYPE_KEY } from "../tokens/retype";
import type { KeyApplicability, Patch, Token } from "../types";

/**
 * Turns aligned before/after token pairs into as few retains as possible.
 * A run keeps one patch while every further token either needs exactly the
 * keys the patch sets or is unaffected by them (already equal, or the key
 * does not apply). Applying the run therefore reproduces the minimal
 * per-token change, so whole-document formatting becomes a single retain.
 * A run ends at its last token that actually changes: tokens after it that
 * only happen to hold the value already are not written, since a concurrent
 * change to them would otherwise be overwritten.
 */
export class PatchRuns {
  private length = 0;
  // Length of the run up to and including its last changed token.
  private changed = 0;
  private patch: Record<string, unknown> | undefined;

  /**
   * Creates the run collector.
   *
   * @param out - Delta receiving finished runs.
   * @param applies - Key applicability.
   */
  constructor(private readonly out: DeltaBuilder, private readonly applies: KeyApplicability) {}

  /**
   * Adds one aligned pair.
   *
   * @param before - Token before the change.
   * @param after - Same-position token after the change.
   */
  add(before: Token, after: Token): void {
    const change = attrChange(before, after);
    if (this.patch !== undefined && this.fits(before, change)) {
      this.length++;
      if (change !== undefined) this.changed = this.length;
      return;
    }
    if (this.patch === undefined && change === undefined) { this.length++; return; }
    this.flush();
    this.length = 1;
    this.changed = 1;
    this.patch = change;
  }

  /** Emits the pending run. */
  flush(): void {
    if (this.patch === undefined) this.out.retain(this.length);
    else this.out.retain(this.changed, this.patch).retain(this.length - this.changed);
    this.length = 0;
    this.changed = 0;
    this.patch = undefined;
  }

  /**
   * Tells whether the current patch reproduces a token's own change.
   *
   * @param before - Token before the change.
   * @param change - Its minimal change.
   * @returns Whether the token can join the run.
   */
  private fits(before: Token, change: Patch | undefined): boolean {
    const patch = this.patch!;
    for (const [key, value] of Object.entries(change ?? {})) if (!(key in patch) || !sameValue(patch[key], value)) return false;
    for (const [key, value] of Object.entries(patch)) {
      if (change !== undefined && key in change) continue;
      if (!this.applies(before, key) || before.k === "x") continue;
      const current = key === TYPE_KEY ? (before.k === "o" ? before.t : undefined) : before.a[key];
      if (value === null ? current !== undefined : !sameValue(current, value)) return false;
    }
    return true;
  }
}

/**
 * Computes the minimal patch turning one token's map into another's.
 *
 * @param before - Token before.
 * @param after - Token after, with the same content key.
 * @returns Patch, or undefined when the maps are equal.
 */
export function attrChange(before: Token, after: Token): Patch | undefined {
  if (before.k === "x" || after.k === "x") return undefined;
  const retyped = before.k === "o" && after.k === "o" && before.t !== after.t;
  if (before.a === after.a && !retyped) return undefined;
  let patch: Record<string, unknown> | undefined = retyped ? { [TYPE_KEY]: after.t } : undefined;
  for (const [key, value] of Object.entries(after.a)) {
    if (!sameValue(before.a[key], value) || !(key in before.a)) (patch ??= {})[key] = value;
  }
  for (const key of Object.keys(before.a)) if (!(key in after.a)) (patch ??= {})[key] = null;
  return patch;
}
