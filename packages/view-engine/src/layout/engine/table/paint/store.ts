import { buildQuireTablePaintModel, type QuireTablePaintModel } from "@quirekit/layout/table";
import type { QuireTableLayoutSnapshot, QuireTablePaintModelStore } from "../types";
import { createQuireTablePaintModelCacheKey } from "./signature";

/** Distinct page fragments retained across frames by one store. */
const maxSignatureEntries = 64;

/** Models the display list resolved for fragment objects of the current snapshot. */
const adoptedModels = new WeakMap<QuireTableLayoutSnapshot, QuireTablePaintModel>();

/**
 * Shares the paint model the display list resolved for one fragment object.
 *
 * Chrome reads the same fragment objects in the same frame, so a store finds
 * the model here before building or keying it again.
 *
 * @param table - Page-projected table snapshot.
 * @param model - Paint model resolved for it.
 */
export function adoptQuireTablePaintModel(table: QuireTableLayoutSnapshot, model: QuireTablePaintModel): void {
  adoptedModels.set(table, model);
}

/**
 * Creates a per-view store of table paint models.
 *
 * A page fragment rebuilt with the same paint inputs (for example after typing
 * ahead of it) finds its previous model by value key; repeated reads of the same
 * fragment object return the same model without building the key again.
 *
 * @returns Paint model store owned by one mounted view.
 */
export function createQuireTablePaintModelStore(): QuireTablePaintModelStore {
  const byTable = new WeakMap<QuireTableLayoutSnapshot, QuireTablePaintModel>();
  const bySignature = new Map<string, QuireTablePaintModel>();
  return {
    read(table) {
      const retained = byTable.get(table);
      if (retained !== undefined) return retained;
      const signature = createQuireTablePaintModelCacheKey(table);
      const model = adoptedModels.get(table) ?? bySignature.get(signature) ?? buildQuireTablePaintModel(table);
      bySignature.delete(signature);
      bySignature.set(signature, model);
      if (bySignature.size > maxSignatureEntries) bySignature.delete(bySignature.keys().next().value!);
      byTable.set(table, model);
      return model;
    }
  };
}
