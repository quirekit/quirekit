import { useMemo } from "react";
import { withRef } from "../shared/react";
import { QuireSpace } from "../layout/layout";
import { useQuireKitMessages } from "../providers/context";
import { QuireSelect } from "../select/select";
import { useControllable } from "../shared/state";
import type { QuireProseFilesProps } from "./types";

/** @param props - Ordered filenames and a lazy source renderer. @returns The active file with an optional selector. */
export const QuireProseFiles = /* @__PURE__ */ withRef(function QuireProseFiles({ files, label, value, defaultValue, onValueChange, children, ...native }: QuireProseFilesProps) {
  const messages = useQuireKitMessages("prose");
  const [selected, change] = useControllable(value, defaultValue ?? "", onValueChange);
  const current = files.find(file => file === selected) ?? files[0];
  const items = useMemo(() => files.map(file => ({ value: file, label: file })), [files]);
  return <QuireSpace {...native} orientation="vertical" block data-qk-prose-files="" data-qk-not-prose="" data-qk-not-typography="">
    {files.length > 1 && current && <QuireSelect label={label ?? messages.sourceFile} items={items} value={current}
      width="100%" onValueChange={next => { if (next !== undefined) change(next); }} />}
    {current && <div key={current} data-source-file={current}>{children(current)}</div>}
  </QuireSpace>;
});
