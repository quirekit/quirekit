import { usePaginationContext } from "@ark-ui/react/pagination";
import { paginationJumpWidth, paginationSizeItems, resolvePaginationJump, type QuireKitPaginationSize } from "@quirekit/ui/shared";
import { useEffect, useState } from "react";
import { QuireInput } from "../../fields/text/input";
import { useQuireKitMessages } from "../../providers/context";
import { QuireSelect } from "../../select/select";

/** @param props - One result navigation control. @returns A page-size selector or committed jump input. */
export function PaginationOptions(props: {
  label: string; size: QuireKitPaginationSize; disabled: boolean; part: "pageSize" | "jumper"; pageSizeOptions: readonly number[];
}) {
  const { label, size, disabled, part, pageSizeOptions } = props;
  const text = useQuireKitMessages("pagination");
  const { page, pageSize, totalPages, setPage, setPageSize } = usePaginationContext();
  const [draft, setDraft] = useState(String(page));
  useEffect(() => { setDraft(String(page)); }, [page, totalPages]);

  /** Keep edits local until a complete number is explicitly committed. */
  function commit(): void {
    if (disabled) return;
    const target = resolvePaginationJump(draft, page, totalPages);
    setDraft(String(target));
    if (target !== page) setPage(target);
  }

  if (part === "pageSize") {
    const items = paginationSizeItems(pageSizeOptions, pageSize, text.perPage);
    return <QuireSelect value={String(pageSize)} items={items} label={text.pageSize(label)} size={size}
      width="max-content" disabled={disabled} onValueChange={value => {
        if (disabled || !value || Number(value) === pageSize || !items.some(item => item.value === value)) return;
        setPage(1);
        setPageSize(Number(value));
      }} />;
  }
  return <div className="qk-pagination__jumper">
    {text.jumpPrefix && <span>{text.jumpPrefix}</span>}
    <QuireInput value={draft} onValueChange={setDraft} size={size} width={paginationJumpWidth(totalPages)}
      textAlign="center" aria-label={text.jumpInput(label)} inputMode="numeric" autoComplete="off"
      disabled={disabled || totalPages <= 1} onBlur={commit} onKeyDown={event => {
        if (event.nativeEvent.isComposing || (event.key !== "Enter" && event.key !== "Escape")) return;
        event.preventDefault();
        if (event.key === "Enter") commit();
        else setDraft(String(page));
      }} />
    {text.jumpSuffix && <span>{text.jumpSuffix}</span>}
  </div>;
}
