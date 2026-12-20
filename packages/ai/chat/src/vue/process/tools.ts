/** Tool labels shared between the activity timeline and per-request accounting. */
export const documentTools: Readonly<Record<string, readonly [chinese: string, english: string, icon: string]>> = {
  ask_user: ["确认需求", "Ask user", "messageSquare"],
  update_plan: ["更新计划", "Update plan", "listTree"],
  attachment_list: ["查看参考文件", "List references", "fileText"],
  attachment_search: ["搜索附件", "Search attachments", "fileText"],
  attachment_analyze: ["计算附件数据", "Calculate range", "fileText"],
  attachment_read: ["读取附件", "Read reference", "fileText"],
  attachment_look: ["查看附件页面", "View attachment pages", "fileText"],
  document_read: ["读取文档", "Read document", "fileText"],
  document_edit: ["修改文档", "Edit document", "edit"],
  document_transform: ["逐段处理文档", "Process document block by block", "textQuote"],
  document_help: ["查看编辑参数", "Look up edit parameters", "bookOpen"],
  skill_read: ["读取技能", "Read skill", "bookOpen"],
  page_look: ["查看页面", "View page", "fileText"],
  slide_look: ["查看幻灯片", "View slide", "fileText"],
  delegate: ["分组同时处理", "Work on parts in parallel", "users"]
};
