import { useLayoutEffect, useState } from "react";
import type { MindMapFormatting } from "@quirekit/mind-map";
import type { MindControls } from "../types";

/** @param controls - Mounted quick picker or property panel. @returns Explicit styles of the last stable selection. */
export function useMindFormatting({ engine, state, revision, report }: MindControls): MindMapFormatting {
  const [values, setValues] = useState<MindMapFormatting>({});
  // Read only on settled changes. Opening a panel during IME composition or a map replacement must not read the transient topic set.
  useLayoutEffect(() => {
    if (state.busy || state.composing) return;
    try { setValues(engine.getFormatting()); } catch (reason) { report(reason); }
  }, [engine, revision, state.selectionVersion, state.busy, state.composing, report]);
  return values;
}
