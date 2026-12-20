import type { Messages } from "./chat/types"

export type { StatusMessages, ComposerMessages, MessageMessages, PartMessages, ReasoningMessages, ToolMessages, ListMessages, ConfirmationMessages, QuestionMessages, Messages } from "./chat/types"

/** Simplified Chinese. */
export const zhCN: Messages = {
  status: {
    pending: "正在等待回复", streaming: "正在生成", complete: "已完成", stopped: "已停止生成", error: "生成失败",
    queued: "等待执行", running: "执行中", waiting: "等待确认", succeeded: "已完成", failed: "执行失败", cancelled: "已取消", interrupted: "结果未确认"
  },
  composer: { label: "消息", placeholder: "输入消息…", submit: "发送", stop: "停止", candidates: "引用与指令候选" },
  message: {
    copy: "复制消息", copied: "已复制", copyError: "复制失败，请重试或手动复制", more: "更多操作",
    previousBranch: "上一个版本", nextBranch: "下一个版本", branchUnavailable: "分支不可用",
    branchPosition: (current, total) => `${current} / ${total}`
  },
  part: { markdownFallback: "未配置 Markdown renderer，暂以源文本显示", unsupported: "暂不支持此内容类型" },
  reasoning: { title: "思考过程" },
  tool: { input: "输入", output: "输出", empty: "暂无可展示的详情" },
  list: { label: "消息列表", loadOlder: "加载更早消息", latest: "回到最新", empty: "暂无消息" },
  confirmation: {
    permission: {
      approve: "允许", reject: "拒绝", pending: "等待确认", submitting: "正在提交",
      approved: "已允许", rejected: "已拒绝", expired: "请求已过期", failed: "提交失败，可重试"
    },
    review: {
      approve: "批准", reject: "拒绝", pending: "等待确认", submitting: "正在提交",
      approved: "已批准", rejected: "已拒绝", expired: "已失效", failed: "提交失败，可重试"
    }
  },
  question: {
    open: "回答问题", submit: "提交回答", submitting: "正在提交", answered: "已回答", expired: "问题已过期",
    required: "请回答这一项", unanswered: "未回答", customRequired: "请填写自定义回答", customPlaceholder: "输入你的回答…",
    showAnswers: "查看回答", hideAnswers: "收起回答", failed: "提交失败，回答已保留",
    position: (current, total) => `${current} / ${total}`
  }
};

/** English. */
export const en: Messages = {
  status: {
    pending: "Waiting for a reply", streaming: "Generating", complete: "Done", stopped: "Generation stopped", error: "Generation failed",
    queued: "Queued", running: "Running", waiting: "Awaiting confirmation", succeeded: "Done", failed: "Failed", cancelled: "Cancelled", interrupted: "Outcome unconfirmed"
  },
  composer: { label: "Message", placeholder: "Type a message…", submit: "Send", stop: "Stop", candidates: "Mention and command suggestions" },
  message: {
    copy: "Copy message", copied: "Copied", copyError: "Copy failed. Try again or copy manually.", more: "More actions",
    previousBranch: "Previous version", nextBranch: "Next version", branchUnavailable: "Version unavailable",
    branchPosition: (current, total) => `${current} / ${total}`
  },
  part: { markdownFallback: "No Markdown renderer configured; showing source text", unsupported: "This content type is not supported" },
  reasoning: { title: "Reasoning" },
  tool: { input: "Input", output: "Output", empty: "No details to show yet" },
  list: { label: "Messages", loadOlder: "Load earlier messages", latest: "Jump to latest", empty: "No messages yet" },
  confirmation: {
    permission: {
      approve: "Allow", reject: "Deny", pending: "Awaiting confirmation", submitting: "Submitting",
      approved: "Allowed", rejected: "Denied", expired: "Request expired", failed: "Submission failed. You can retry."
    },
    review: {
      approve: "Approve", reject: "Reject", pending: "Awaiting review", submitting: "Submitting",
      approved: "Approved", rejected: "Rejected", expired: "Expired", failed: "Failed. Try again."
    }
  },
  question: {
    open: "Answer", submit: "Submit answers", submitting: "Submitting", answered: "Answered", expired: "Question expired",
    required: "Please answer this question", unanswered: "Not answered", customRequired: "Please enter your own answer",
    customPlaceholder: "Type your answer…", showAnswers: "Show answers", hideAnswers: "Hide answers",
    failed: "Submission failed. Your answers are kept.",
    position: (current, total) => `${current} of ${total}`
  }
};
