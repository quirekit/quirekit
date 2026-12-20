import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  QuireButton, QuireDialogCloseTrigger, QuireDialogContent, QuireDialogRoot, QuireDialogTrigger,
  QuireIcon, QuireIconButton, QuireSelect, QuireThemeProvider, QuireToolbar, QuireToolbarAction,
  QuireToolbarGroup, QuireToolbarSeparator, QuireToolbarToggle
} from "@quirekit/ui-react";
import { access, alignments, ending, formats, paragraph, themes, title } from "./document";
import "@quirekit/ui-react/styles.css";
import "./layout.css";

/** @returns A local document preview exercising real controls without an editor runtime. */
function Preview() {
  const [dark, setDark] = useState(false);
  const [marks, setMarks] = useState<Record<string, boolean>>({});
  const [alignment, setAlignment] = useState<typeof alignments[number]["value"]>("left");
  const [level, setLevel] = useState("private");
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState("");
  return <QuireThemeProvider theme={dark ? themes.dark : themes.light}>
    <main>
      <nav>
        <QuireIcon name="fileText" /><strong>QuireKit</strong><small>React</small>
        <QuireIconButton label="切换主题" onClick={() => setDark(!dark)}><QuireIcon name={dark ? "sun" : "moon"} /></QuireIconButton>
      </nav>
      <section>
        <header>
          <h1>海岸手记</h1>
          <QuireSelect label="可见范围" items={access} width="118px" name="access" value={level}
            onValueChange={value => { setLevel(value ?? "private"); setSaved(""); }} />
          <QuireDialogRoot open={open} onOpenChange={setOpen}>
            <QuireDialogTrigger asChild>
              <QuireButton color="primary" variant="solid" leading={<QuireIcon name="share" />}>分享</QuireButton>
            </QuireDialogTrigger>
            <QuireDialogContent as="form" title="分享文稿" description="选择谁可以阅读《海岸手记》。"
              size="small" height="auto" onSubmit={event => {
                event.preventDefault();
                const value = String(new FormData(event.currentTarget as HTMLFormElement).get("permission"));
                setLevel(value);
                setSaved(access.find(item => item.value === value)?.label ?? "");
                setOpen(false);
              }}
              footer={<>
                <QuireDialogCloseTrigger asChild><QuireButton>取消</QuireButton></QuireDialogCloseTrigger>
                <QuireButton type="submit" color="primary" variant="solid">确认分享</QuireButton>
              </>}>
              <QuireSelect label="阅读权限" items={access} defaultValue={level} name="permission" width="100%" required />
            </QuireDialogContent>
          </QuireDialogRoot>
        </header>
        <QuireToolbar label="文稿格式" variant="outlined" align="start">
          <QuireToolbarGroup label="文字">
            {formats.map(({ name, label, key }) => <QuireToolbarToggle key={name} label={label}
              pressed={!!marks[name]} shortcut={["Mod", key]} onPressedChange={value => setMarks({ ...marks, [name]: value })}>
              <QuireIcon name={name} />
            </QuireToolbarToggle>)}
          </QuireToolbarGroup>
          <QuireToolbarSeparator />
          <QuireToolbarAction disabled label="插入链接" disabledReason="请先选择文字"><QuireIcon name="link" /></QuireToolbarAction>
          <QuireToolbarSeparator />
          <QuireToolbarGroup label="段落">
            {alignments.map(({ name, label, value }) => <QuireToolbarToggle key={name} label={label}
              pressed={alignment === value} onActivate={() => setAlignment(value)}><QuireIcon name={name} /></QuireToolbarToggle>)}
          </QuireToolbarGroup>
        </QuireToolbar>
        <article style={{ textAlign: alignment }}>
          <div>旅行随笔　/　第一章</div>
          <h2>{title}</h2>
          <p style={{ fontWeight: marks.bold ? 700 : 400, fontStyle: marks.italic ? "italic" : "normal",
            textDecoration: marks.underline ? "underline" : "none" }}>{paragraph}</p>
          <p>{ending}</p>
        </article>
        <footer>
          <span role="status">{saved ? "已分享 · " + saved : "文稿预览"}</span>
          <QuireButton disabled={!Object.values(marks).some(Boolean) && alignment === "left"}
            onClick={() => { setMarks({}); setAlignment("left"); }}>重置格式</QuireButton>
        </footer>
      </section>
    </main>
  </QuireThemeProvider>;
}

createRoot(document.getElementById("app")!).render(<StrictMode><Preview /></StrictMode>);
