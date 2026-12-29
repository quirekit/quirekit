import { blue, caption, dot, gold, ink, lilac, mint, paper, path, rect, rose, star } from "./primitives";
import type { Design } from "../types";

/** @param t - Interface language. @returns Compositions for publishing and planning. */
export function layouts(t: (zh: string, en: string) => string): Design[] {
  const chapters = [t("开场", "Opening"), t("展开", "Story"), t("结尾", "Closing")];
  const colors = [gold, blue, mint];
  return [
    [
      "竖版封面",
      "Portrait cover",
      [
        rect(0, 0, 300, 400, paper),
        rect(23, 26, 112, 39, gold),
        caption("VOL. 01", 79, 45, 18),
        star(249, 56, 31, 4, rose),
        caption(t("我的周末", "Weekend"), 150, 116, 42),
        caption(t("灵感手记", "notebook"), 150, 177, 42),
        rect(25, 228, 250, 142, mint),
        dot(217, 269, 25, gold),
        path([27, 337, 101, 254, 154, 319, 186, 293, 272, 353, 266, 367, 34, 367], blue)
      ]
    ],
    [
      "视频封面",
      "Video cover",
      [
        rect(0, 0, 480, 270, blue),
        rect(28, 28, 424, 214, paper),
        caption("VLOG  /  01", 237, 75, 22),
        caption(t("一起去旅行", "Travel with me"), 240, 144, 44),
        path([113, 196, 362, 196], "transparent", rose, 8),
        star(430, 41, 35)
      ]
    ],
    [
      "图文卡片",
      "Photo card",
      [rect(0, 0, 310, 372, paper), rect(18, 18, 274, 269, lilac), dot(154, 145, 49, gold), caption(t("今日份美好", "Little joys"), 155, 328, 28)]
    ],
    [
      "短视频分镜",
      "Storyboard",
      chapters.flatMap((name, i) => [
        rect(i * 194, 0, 176, 120, colors[i]!),
        caption("0" + (i + 1), i * 194 + 88, 60, 36),
        caption(name, i * 194 + 88, 150, 21)
      ])
    ],
    [
      "内容清单",
      "Checklist",
      [
        rect(0, 0, 310, 274, paper),
        rect(72, -12, 166, 43, gold),
        caption(t("发布前检查", "Checklist"), 155, 10, 20),
        ...[t("准备素材", "Gather assets"), t("写好脚本", "Write script"), t("制作封面", "Make cover"), t("发布作品", "Publish")].flatMap((name, i) => [
          rect(26, 59 + i * 50, 27, 27, mint),
          caption(name, 171, 72 + i * 50, 20)
        ])
      ]
    ],
    [
      "引用卡",
      "Quote card",
      [
        rect(0, 0, 380, 212, ink),
        caption("“", 55, 56, 62, gold),
        caption(t("记录每个好点子", "Keep every idea"), 189, 109, 30, paper),
        caption("—  NOTES  —", 190, 170, 16, mint)
      ]
    ],
    [
      "前后对比",
      "Before & after",
      [
        rect(0, 0, 195, 214, lilac),
        rect(207, 0, 195, 214, mint),
        caption(t("改造前", "Before"), 97, 40),
        caption(t("改造后", "After"), 304, 40),
        dot(201, 112, 34, paper),
        caption("VS", 201, 112, 21)
      ]
    ],
    [
      "结尾互动",
      "Closing slide",
      [
        rect(0, 0, 420, 236, mint),
        star(65, 52, 30),
        caption(t("下期想看什么？", "What’s next?"), 210, 100, 34),
        rect(100, 151, 220, 54, paper),
        caption(t("评论区聊聊", "Leave a comment"), 210, 178, 20)
      ]
    ],
    [
      "时间轴",
      "Timeline",
      [path([0, 55, 450, 55]), ...chapters.flatMap((name, i) => [dot(55 + 170 * i, 55, 20, colors[i]!), caption(name, 55 + 170 * i, 111)])]
    ],
    [
      "柱形图",
      "Bar chart",
      [...[52, 111, 97, 174].map((h, i) => rect(i * 65, 180 - h, 45, h, [rose, gold, blue, mint][i]!)), path([-23, 0, -23, 180, 263, 180])]
    ],
    [
      "增长趋势",
      "Growth",
      [
        path([0, 0, 0, 170, 276, 170]),
        { ...path([25, 139, 88, 63, 146, 91, 248, 12], "transparent", ink, 5), type: "arrow", endArrowhead: "arrow" },
        dot(88, 63, 11, mint),
        dot(146, 91, 11, gold)
      ]
    ],
    ["三步法", "Three steps", chapters.flatMap((name, i) => [rect(i * 145, 0, 120, 70, colors[i]!), caption(name, i * 145 + 60, 35, 19)])],
    [
      "四象限",
      "Quadrants",
      [gold, mint, lilac, blue].flatMap((color, i) => [
        rect((i % 2) * 151, Math.floor(i / 2) * 108, 141, 98, color),
        caption("0" + (i + 1), (i % 2) * 151 + 70, Math.floor(i / 2) * 108 + 49)
      ])
    ],
    ["进度条", "Progress", [rect(0, 0, 300, 45, paper), rect(0, 0, 225, 45, mint), caption("75%", 114, 22, 20)]]
  ];
}
