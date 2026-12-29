import { blue, caption, dot, gold, ink, lilac, mint, paper, path, rect, rose, star } from "./primitives";
import type { Design } from "../types";

/** @returns Original vector motifs with independent colors, text and paths. */
export function stickers(): Design[] {
  const eyes = [dot(60, 60, 4, ink), dot(96, 60, 4, ink)];
  const sun = Array.from({ length: 12 }, (_, i) => {
    const a = (Math.PI * i) / 6,
      dx = Math.cos(a),
      dy = Math.sin(a);
    return path([78 + dx * 63, 76 + dy * 63, 78 + dx * 77, 76 + dy * 77], "transparent", rose, 6);
  });
  return [
    ["笑脸", "Smile", [dot(78, 76, 70, gold), ...eyes, path([46, 88, 57, 100, 75, 106, 96, 101, 109, 88])]],
    ["星星", "Stars", [star(70, 74, 67), star(139, 30, 28, 4, rose), star(150, 85, 15, 4, mint)]],
    [
      "爱心",
      "Heart",
      [
        path([80, 141, 14, 75, 6, 52, 12, 28, 29, 16, 52, 16, 79, 40, 105, 16, 130, 16, 147, 30, 152, 53, 144, 76], rose),
        path([28, 48, 37, 37, 48, 37], "transparent", paper, 7)
      ]
    ],
    ["闪电", "Lightning", [path([73, 0, 10, 91, 62, 84, 41, 159, 132, 52, 75, 61, 110, 0], gold), path([117, 12, 135, 0]), path([128, 30, 150, 26])]],
    ["小太阳", "Sunshine", [...sun, dot(78, 76, 52, gold), ...eyes, path([64, 85, 78, 93, 92, 85])]],
    [
      "云朵",
      "Cloud",
      [
        rect(10, 60, 180, 65, paper),
        dot(63, 65, 36, paper),
        dot(119, 50, 48, paper),
        rect(25, 65, 150, 52, paper, paper),
        dot(64, 86, 4, ink),
        dot(129, 86, 4, ink),
        path([88, 98, 96, 103, 104, 98])
      ]
    ],
    [
      "雏菊",
      "Daisy",
      [
        ...Array.from({ length: 8 }, (_, i) => dot(82 + Math.sin((i * Math.PI) / 4) * 49, 82 + Math.cos((i * Math.PI) / 4) * 49, 24, paper)),
        dot(82, 82, 32, gold)
      ]
    ],
    [
      "相机",
      "Camera",
      [
        rect(38, 8, 64, 35, ink),
        rect(5, 26, 176, 107, blue),
        rect(5, 56, 176, 60, paper),
        dot(91, 82, 43, lilac),
        dot(91, 82, 31, ink),
        dot(80, 71, 8, paper),
        dot(158, 43, 6, rose)
      ]
    ],
    ["播放", "Play video", [rect(0, 0, 172, 110, rose), path([66, 25, 117, 56, 66, 87], paper)]],
    [
      "拍板",
      "Clapperboard",
      [
        rect(4, 44, 170, 96, ink),
        path([6, 52, 0, 23, 162, 0, 168, 29], paper),
        ...Array.from({ length: 5 }, (_, i) => path([16 + i * 31, 24 - i * 4, 32 + i * 31, 44 - i * 4], "transparent", ink, 8)),
        caption("TAKE  01", 89, 92, 24, paper)
      ]
    ],
    [
      "麦克风",
      "Microphone",
      [
        rect(42, 0, 62, 104, lilac),
        path([24, 67, 24, 94, 43, 117, 73, 123, 103, 117, 122, 94, 122, 67]),
        path([73, 125, 73, 150]),
        path([44, 151, 102, 151]),
        path([44, 35, 65, 35]),
        path([44, 55, 65, 55])
      ]
    ],
    [
      "礼物",
      "Gift",
      [
        path([81, 50, 29, 22, 31, 2, 58, 3], rose),
        path([81, 50, 130, 22, 130, 2, 104, 3], rose),
        rect(10, 49, 141, 98, gold),
        rect(0, 39, 161, 33, gold),
        rect(66, 39, 31, 108, rose)
      ]
    ],
    [
      "灯泡",
      "Light bulb",
      [dot(80, 63, 58, gold), path([64, 111, 53, 62, 80, 79, 106, 62, 94, 111]), rect(53, 108, 54, 32, paper), path([69, 147, 91, 147])]
    ],
    [
      "火箭",
      "Rocket",
      [
        path([74, 154, 56, 126, 76, 110, 93, 128], gold),
        path([19, 127, 25, 87, 76, 52, 126, 87, 132, 127, 76, 111], rose),
        path([50, 114, 43, 58, 56, 20, 76, 0, 96, 20, 109, 58, 102, 114], paper),
        dot(76, 61, 17, blue)
      ]
    ],
    [
      "咖啡",
      "Coffee",
      [
        dot(136, 85, 30, gold),
        dot(136, 85, 16, paper),
        rect(15, 52, 114, 92, mint),
        path([4, 148, 147, 148]),
        ...[45, 72, 99].map(x => path([x, 34, x - 6, 20, x, 6]))
      ]
    ],
    [
      "盆栽",
      "Plant",
      [
        path([83, 97, 83, 29]),
        path([80, 74, 32, 65, 9, 31, 43, 31, 71, 51], mint),
        path([83, 55, 97, 23, 143, 0, 136, 34, 108, 55], mint),
        path([32, 92, 130, 92, 113, 157, 48, 157], rose),
        rect(26, 85, 109, 20, gold)
      ]
    ],
    [
      "信封",
      "Envelope",
      [rect(0, 0, 176, 114, gold), path([5, 107, 88, 44, 171, 107]), path([1, 8, 87, 75, 175, 8, 168, 1, 8, 1], paper), dot(88, 73, 17, rose)]
    ],
    ["时钟", "Clock", [dot(80, 80, 72, blue), dot(80, 80, 61, paper), path([80, 36, 80, 80, 112, 95], "transparent", ink, 7), dot(80, 80, 6, rose)]]
  ];
}
