import type { StorageMessages } from "./types.js";

/** Simplified Chinese texts. */
export const chineseMessages: StorageMessages = {
  open: "从存储打开", save: "保存到存储", openAction: "打开", saveAction: "保存",
  connections: "存储", add: "添加存储", addTitle: "添加存储", edit: "连接设置",
  kind: "存储类型", unavailable: "当前浏览器不支持", label: "名称",
  connect: "测试并保存", back: "返回", remove: "移除", removeTitle: "移除这个存储？",
  removeHint: "只移除连接信息，不会删除其中的文件。",
  chooseFolder: "选择文件夹", secretKept: "不填写则保留原来的内容。",
  files: "文件", refresh: "刷新", more: "加载更多",
  incomplete: "文件较多，存储服务没有返回全部内容。", empty: "这个文件夹是空的", loading: "正在读取…",
  newFolder: "新建文件夹", create: "创建", fileName: "文件名",
  authorize: "授权访问", signIn: "填写登录信息", signInRejected: "登录信息不正确，请检查后重试。", retry: "重试", failed: "无法打开",
  cancel: "取消", replaceTitle: "替换已有文件？", replace: "替换",
  conflictTitle: "文件在别处被修改过", missingTitle: "文件已不在原位置",
  conflictHint: "你打开之后，存储中的文件发生了变化。你的改动尚未保存，存储中的文件也没有被覆盖。",
  missingHint: "文件可能已被删除、移动或改名。你的改动尚未保存，仍在编辑器中。",
  remoteModified: "存储中的修改时间", remoteSize: "存储中的大小",
  saveCopy: "另存为", openLatest: "打开最新版本", overwrite: "仍然覆盖", recreate: "重新创建",
  readOnly: "这个连接只能读取，不能保存。",
  guarantees: {
    atomic: "",
    checked: "保存前会核对文件是否在别处被修改；两处同时保存时，仍可能有一方的改动被覆盖。",
    none: "这个存储无法发现别处的改动，保存会直接覆盖已有内容。"
  },
  errors: {
    conflict: "文件在别处被修改过，请重新打开后再试。",
    "already-exists": "已有同名文件或文件夹，请换一个名称。",
    "not-found": "找不到这个文件或文件夹。",
    "not-empty": "文件夹里还有内容。",
    locked: "文件正被其他程序占用，请稍后再试。",
    unauthenticated: "需要重新授权或填写登录信息。",
    forbidden: "这里不允许执行这个操作。请换一个文件夹，或检查账号权限。",
    "rate-limited": "请求过于频繁，请稍后再试。",
    "quota-exceeded": "存储空间不足。",
    "too-large": "文件超过了这个存储允许的大小。",
    unreachable: "无法连接。请检查网络和地址，并确认存储服务允许网页跨域访问。",
    unsupported: "这个存储不支持该操作。",
    "invalid-path": "名称不能使用，请换一个。",
    "invalid-config": "连接信息不完整或不正确。",
    aborted: "操作已取消。",
    unexpected: "存储返回了无法识别的结果，请稍后再试。"
  },
  replaceHint: name => `“${name}”已经存在，保存后会替换它的内容。`
};
