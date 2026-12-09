/** @param locale - Requested interface language. @returns Fixed-size labels for one renderer instance. */
export function mindMapRuntimeMessages(locale = "zh-CN") {
  return /^en(?:-|$)/iu.test(locale.trim()) ? {
    canvas: "Mind map canvas", branch: "Branch topic", child: "Subtopic", parent: "Parent topic", floating: "Floating topic",
    invalidDrop: "Cannot attach a topic to itself or its descendants", detach: "Release to create a floating topic",
    dragHint: "Drag between siblings to reorder · Hold Alt/Option to detach",
    insertBefore: "Release to move before “{topic}”", insertAfter: "Release to move after “{topic}”",
    attach: "Release to attach to “{topic}”", addChild: "Add subtopic (Tab)", addSibling: "Add topic (Enter)", caption: "Caption (Enter to save, Esc to cancel)",
    marks: { link: "Link: ", note: "Note: ", kind: "Type: ", labels: "Label: ", ref: "Reference: " },
  } : {
    canvas: "思维导图编辑区", branch: "分支主题", child: "子主题", parent: "父主题", floating: "自由主题",
    invalidDrop: "不能挂接到自身或子主题", detach: "松开成为自由主题", attach: "松开挂接到「{topic}」",
    dragHint: "拖到同级主题之间排序 · 按住 Alt/Option 可分离",
    insertBefore: "松开移到「{topic}」之前", insertAfter: "松开移到「{topic}」之后",
    addChild: "新增子主题（Tab）", addSibling: "新增同级主题（Enter）", caption: "标注文字（Enter 保存，Esc 取消）",
    marks: { link: "链接：", note: "备注：", kind: "类型：", labels: "标签：", ref: "引用：" },
  };
}
