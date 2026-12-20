import { observeNarrowLayout } from "@quirekit/ui/shared";
import { useLayoutEffect, useState } from "react";

/**
 * Track available room independently of input modality.
 * @param host - Mounted control or workspace, typically captured with a callback ref.
 * @param limit - Largest CSS width that uses compact controls.
 * @returns Whether the host needs the narrow presentation.
 */
export function useQuireNarrowLayout(host: HTMLElement | null | undefined, limit = 720): boolean {
  const [narrow, setNarrow] = useState(false);
  useLayoutEffect(() => host ? observeNarrowLayout(host, limit, setNarrow) : undefined, [host, limit]);
  return narrow;
}
