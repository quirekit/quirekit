import { useQuireKitLocale } from "@quirekit/ui-react";
import { translateBlockText, type BlockTextValues } from "@quirekit/block-editor/controls";

/** @returns The shared product dictionary bound to the mounted locale. */
export function useBlockCopy() {
  const locale = useQuireKitLocale();
  return (source: string, values?: BlockTextValues) => translateBlockText(locale, source, values);
}
