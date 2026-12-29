/**
 * @param page - Zero-based page or slide.
 * @param total - Number of items.
 * @param en - English labels.
 * @returns Bounded icon navigation with a non-interactive page indicator.
 */
export function pageNavigation(page: number, total: number, en: boolean) {
  return [
    { value: "prev", icon: "chevronLeft", label: en ? "Previous" : "上一页", disabled: page <= 0 },
    { value: "page", label: en ? "Current page" : "当前页", text: (page + 1) + " / " + total, disabled: true },
    { value: "next", icon: "chevronRight", label: en ? "Next" : "下一页", disabled: page >= total - 1 }
  ];
}
