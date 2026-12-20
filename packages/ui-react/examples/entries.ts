export const entries = [
  { value: "more", label: "More", kind: "submenu", children: [
    { value: "locked", label: "Locked", disabled: true }, { value: "copy", label: "Copy" }
  ] },
  { value: "rename", label: "Rename" },
  { value: "cut", label: "Cut", shortcut: "⌘X" }
] as const;

/** Mixed icon use in one group, followed by a text-only group. */
export const sheetActions = [
  { value: "link", label: "Copy link", group: "共享", icon: "copy" },
  { value: "history", label: "查看版本", group: "共享", description: "Jahresabschlussbericht_2026_AbteilungsübergreifendeZusammenfassung.pdf" },
  { value: "remove", label: "移除快捷方式", group: "个人空间", danger: true }
] as const;

/** Exercise the same commands with a mouse or a touch directory. */
export const documentActions = [
  { kind: "branch", value: "export", label: "导出", children: [
    { kind: "command", value: "pdf", label: "PDF" }, { kind: "command", value: "text", label: "纯文本" }
  ] },
  { kind: "command", value: "copy", label: "创建副本" }
] as const;
