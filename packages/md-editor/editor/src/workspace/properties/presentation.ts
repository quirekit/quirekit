import { propertyFormEditable, type DocumentPropertiesProps, type DocumentProperty } from "@quirekit/msfe-markdown-extras";

const visibleProperties = 6;
const visibleTags = 4;

/** @param view - Accepted YAML projection. @returns Labels and disclosure limits for the property list. */
export function mdPropertyPanel({ locale, data }: DocumentPropertiesProps) {
  const en = locale === "en";
  const extra = data.entries.length - visibleProperties;
  return {
    limit: visibleProperties, extra,
    title: en ? "Document properties" : "文档属性",
    name: en ? "Property name" : "属性名",
    value: en ? "Property value" : "属性值",
    add: en ? "Add property" : "添加属性",
    save: en ? "Save" : "保存", cancel: en ? "Cancel" : "取消",
    source: en ? "View source" : "查看源码",
    fewer: en ? "Show fewer" : "收起更多属性",
    more: en ? "Show " + extra + " more" : "展开其余 " + extra + " 项",
  };
}

/** @param view - Current host permissions. @param entry - A single typed field. @returns Field actions and labels. */
export function mdPropertyRow(view: DocumentPropertiesProps, entry: DocumentProperty) {
  const en = view.locale === "en";
  const simple = propertyFormEditable(entry);
  const list = Array.isArray(entry.value);
  const toggle = typeof entry.value === "boolean";
  const icon = list ? "listBullet" : toggle ? "checkbox" : entry.value === undefined ? "code" : "type";
  return {
    icon, list, toggle, simple, editable: !view.readOnly && simple,
    multiline: list || typeof entry.value === "string" && /[\r\n]/u.test(entry.value),
    save: en ? "Save" : "保存", cancel: en ? "Cancel" : "取消",
    edit: (en ? "Edit " : "编辑 ") + entry.key,
    remove: (en ? "Remove " : "删除 ") + entry.key,
    expand: (en ? "Expand " : "展开 ") + entry.key,
    collapse: (en ? "Collapse " : "收起 ") + entry.key,
    source: view.readOnly ? (en ? "View source" : "查看源码") : (en ? "Edit in source" : "在源码中编辑"),
    listHint: en ? "One item per line · ⌘/Ctrl + Enter to save" : "每行一项 · ⌘/Ctrl + Enter 保存",
  };
}

/** @param entry - Typed scalar, list or complex source fragment. @param expanded - Whether to show all tags. @param english - Host language. @returns Bounded display without altering YAML. */
export function mdPropertyValue(entry: DocumentProperty, expanded: boolean, english: boolean) {
  const { value } = entry;
  const items: readonly (string | boolean | number | null)[] | undefined = Array.isArray(value) ? value : undefined;
  const text = items ? "" : value === undefined ? entry.source : String(value);
  return {
    items: items && !expanded ? items.slice(0, visibleTags) : items,
    more: items && !expanded ? Math.max(0, items.length - visibleTags) : 0,
    emptyList: english ? "Empty list" : "空列表",
    muted: text === "" || value === null,
    text: text || (english ? "Empty" : "空值"),
  };
}

/**
 * @param element - This one property preview.
 * @param entry - Its accepted source value.
 * @param report - Invoked only for a collapsed preview.
 * @returns Resize listener cleanup.
 */
export function watchMdPropertyOverflow(element: HTMLElement, entry: DocumentProperty, report: (value: boolean) => void) {
  /** Bound the measurement to the collapsed value or its first four tags. */
  function measure(): void {
    const clipped = [...element.querySelectorAll<HTMLElement>("[data-property-truncation]")]
      .some(item => item.clientWidth > 0 && (item.scrollWidth > item.clientWidth + 1 || item.scrollHeight > item.clientHeight + 1));
    report(clipped || Array.isArray(entry.value) && entry.value.length > visibleTags);
  }
  const Observer = element.ownerDocument.defaultView?.ResizeObserver;
  const observer = Observer && new Observer(measure);
  observer?.observe(element);
  measure();
  return () => observer?.disconnect();
}
