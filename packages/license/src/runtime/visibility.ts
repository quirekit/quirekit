import type { QuireKitProduct } from "../types";
import { checkQuireKitLicense, subscribeQuireKitLicense } from "./state";

/**
 * @param product - Product that owns the mounted workspace.
 * @returns A read-only notice source following changes to the application license.
 */
export function createQuireKitLicenseNotice(product: QuireKitProduct) {
  return {
    /** @returns Whether this product needs the developer edition notice. */
    read: async () => (await checkQuireKitLicense(product)).status !== "licensed",
    subscribe: subscribeQuireKitLicense
  };
}
