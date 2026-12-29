import { useEffect, useState } from "react";
import type { DataSet } from "@quirekit/data-view";
import { dataViewMessages, readDataViewSnapshot } from "@quirekit/data-view-editor/controls";
import type { DataViewProps } from "./types";

/** @param props - Source from the host, fixed while local view edits run.
 * @param en - Language of the diagnostic.
 * @returns One consistent external snapshot for the lifetime of this source. */
export function useSnapshot({ value, provider }: DataViewProps, en: boolean) {
  const [result, setResult] = useState<Pick<DataViewProps,"provider" | "value"> & { data?: DataSet | null; error?: string }>();
  useEffect(() => {
    if (value.source.kind === "inline" || !provider) return;
    const job = new AbortController();
    void readDataViewSnapshot(value, provider, job.signal).then(data => {
      if (!job.signal.aborted) setResult({value, provider, data});
    }).catch(reason => {
      if (!job.signal.aborted) setResult({value, provider, error:reason instanceof Error ? reason.message : String(reason)});
    });
    return () => job.abort();
  }, [value, provider]);
  const current = result?.value === value && result.provider === provider ? result : undefined;
  return { external: current?.data ?? undefined, error: current?.data === null ? dataViewMessages(en).snapshotRequired : current?.error };
}
