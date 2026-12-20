import { createTheme } from "@quirekit/ui/shared";

export const themes = { light: createTheme(), dark: createTheme({ scheme: "dark" }) };
export const access = [
  { label: "仅自己", value: "private" },
  { label: "指定成员", value: "members", disabled: true },
  { label: "团队可见", value: "team" }
];
export const formats = [
  { name: "bold", label: "加粗", key: "B" },
  { name: "italic", label: "斜体", key: "I" },
  { name: "underline", label: "下划线", key: "U" }
];
export const alignments = [
  { name: "alignStart", label: "左对齐", value: "left" },
  { name: "alignCenter", label: "居中", value: "center" },
  { name: "alignEnd", label: "右对齐", value: "right" }
] as const;
export const title = "在城市边缘，听见潮汐";
export const paragraph = "清晨六点，海边的旧车站刚刚开门。潮水顺着石阶一点点退去，露出细小的贝壳和昨夜渔船留下的绳结。";
export const ending = "从车站向东走，穿过最后一排低矮的房子，就能看见白色的灯塔。";
