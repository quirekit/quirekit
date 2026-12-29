import { blue, caption, dot, gold, ink, lilac, mint, paper, path, rect, rose, star } from "./primitives";
import type { Design } from "../types";

/** @param t - Interface language. @returns Callouts, reactions and reusable annotations. */
export function marks(t: (zh: string, en: string) => string): Design[] {
  return [
    [
      "对话气泡",
      "Speech bubble",
      [path([0, 0, 220, 0, 220, 95, 78, 95, 35, 130, 42, 95, 0, 95], paper), caption(t("说点什么…", "Say something…"), 110, 47, 22)]
    ],
    [
      "想法气泡",
      "Thought bubble",
      [{ ...dot(102, 55, 55, blue), x: 0, width: 209 }, dot(42, 120, 12, blue), dot(18, 140, 6, blue), caption(t("如果…", "What if…"), 105, 55)]
    ],
    ["红旗", "Flag", [path([12, 0, 12, 155]), path([13, 5, 155, 5, 119, 41, 155, 78, 13, 78], rose)]],
    [
      "丝带标题",
      "Ribbon",
      [
        path([0, 25, 50, 25, 50, 85, 0, 85, 17, 55], rose),
        path([210, 25, 260, 25, 243, 55, 260, 85, 210, 85], rose),
        rect(30, 4, 200, 62, gold),
        caption(t("今日推荐", "Top picks"), 130, 35)
      ]
    ],
    ["爆炸标签", "Pop badge", [star(87, 78, 84, 12, rose), caption("NEW", 87, 78, 32)]],
    ["提示", "Pro tip", [rect(18, 0, 167, 67, mint), dot(20, 33, 28, gold), caption("!", 20, 33, 33), caption(t("小技巧", "TIP"), 113, 34)]],
    ["打勾", "Check mark", [dot(70, 70, 63, mint), path([36, 69, 60, 92, 107, 41], "transparent", ink, 10)]],
    ["错误", "Cross mark", [dot(70, 70, 63, rose), path([45, 45, 95, 95], "transparent", ink, 10), path([45, 95, 95, 45], "transparent", ink, 10)]],
    ["双下划线", "Underline", [path([0, 27, 82, 9, 155, 8, 236, 0], "transparent", rose, 8), path([40, 43, 119, 31, 208, 26], "transparent", rose, 6)]],
    [
      "强调圈",
      "Highlight ring",
      [path([168, 8, 119, 2, 60, 9, 17, 31, 4, 57, 16, 78, 61, 91, 146, 89, 212, 66, 234, 41, 218, 16, 165, 9, 66, 18], "transparent", rose, 6)]
    ],
    [
      "放大镜",
      "Magnifier",
      [
        path([97, 96, 154, 153], "transparent", ink, 18),
        dot(65, 63, 57, blue),
        dot(65, 63, 44, paper),
        path([38, 59, 44, 47, 57, 39], "transparent", blue, 7)
      ]
    ],
    [
      "弯箭头",
      "Curved arrow",
      [{ ...path([6, 92, 46, 31, 134, 18, 196, 48], "transparent", rose, 7), type: "arrow", roundness: { type: 2 }, endArrowhead: "arrow" }]
    ],
    ["点赞关注", "Follow", [rect(0, 0, 206, 66, ink), rect(-5, -6, 206, 66, rose), caption(t("＋ 关注我", "＋ Follow"), 98, 26, 28, paper)]],
    ["收藏星标", "Save for later", [rect(0, 0, 229, 76, lilac), star(38, 39, 29), caption(t("记得收藏", "Save this"), 143, 38)]],
    [
      "滑动翻页",
      "Swipe",
      [
        caption(t("向左滑动", "Swipe left"), 100, 22),
        ...[4, 29, 54].map(x => path([x + 18, 51, x, 71, x + 18, 91], "transparent", ink, 6)),
        path([80, 71, 195, 71], "transparent", ink, 6)
      ]
    ],
    ["定位", "Location pin", [path([16, 78, 108, 78, 62, 151], rose), dot(62, 61, 49, rose), dot(62, 61, 18, paper)]]
  ];
}
