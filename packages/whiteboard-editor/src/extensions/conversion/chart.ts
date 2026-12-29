import { createItem, layoutText, stroke } from "../../plugin";
import type { Item, Point } from "../../plugin";
import { v4 as uuid } from "uuid";

const colors = ["#4054db", "#12886b", "#d66728", "#9153b4", "#2280aa", "#c8486e", "#876733", "#627591"];

/** @param text - Delimited plain text. @returns A rectangular numeric table, or undefined without consuming ordinary paste. */
export function table(text: string) {
  if (text.length > 30000) return;
  const delimiter = text.includes("\t") ? "\t" : /[,，;]/;
  const rows = text
    .split(/\r?\n/)
    .filter((row) => row.trim())
    .map((row) => row.split(delimiter).map((cell) => cell.trim()));
  const count = (rows[0]?.length ?? 0) - 1;
  if (count < 1 || count > colors.length || rows.some((row) => row.length !== count + 1)) return;
  const numeric = (cell: string) => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(cell) && Number.isFinite(+cell);
  const header = rows[0]!.slice(1).every((cell) => cell && !numeric(cell)) ? rows.shift()!.slice(1) : undefined;
  if (!rows.length || rows.length > 100 || rows.some((row) => !row[0] || !row.slice(1).every(numeric))) return;
  const series = Array.from({ length: count }, (_, column) => ({
    name: header?.[column] ?? String(column + 1),
    color: colors[column]!,
    values: rows.map((row) => Number(row[column + 1]))
  }));
  return { labels: rows.map((row) => row[0]!), series };
}

/** @param text - Tabular values. @param mode - Editable chart geometry.
 * @returns A named legend, shared numeric scale and grouped native shapes.
 */
export function chart(text: string, mode: "line" | "bar" | "radar"): Item[] | undefined {
  const data = table(text);
  if (!data) return;
  const { labels, series } = data;
  const radar = mode === "radar",
    lines = mode === "line";
  if ((lines && labels.length < 2) || (radar && (labels.length < 3 || labels.length > 16))) return;
  const values = series.flatMap((entry) => entry.values);
  const high = Math.max(0, ...values),
    low = Math.min(0, ...values);
  const span = high - low || 1;
  const scale = 220 / span,
    zero = high * scale;
  if (!Number.isFinite(zero) || !Number.isFinite(scale) || !scale) return;
  const result: Item[] = [];
  const step = Math.max(112, series.length * 52);
  /** @param value - Visible label. @param x - Center. @param y - Top. @param width - Wrap width. @param color - Foreground. */
  function label(value: string, x: number, y: number, width = 106, color = "#263750"): void {
    result.push(
      layoutText({
        ...createItem("text", { x: x - width / 2, y }),
        width,
        fontSize: 16,
        strokeColor: color,
        textAlign: "center",
        autoResize: false,
        originalText: value
      })
    );
  }
  /** @param points - Native polyline. @param color - Series or axis color. @param weight - Line thickness. */
  function path(points: Point[], color: string, weight: number): void {
    result.push(stroke({ ...createItem("line", points[0]!), strokeWidth: weight, strokeColor: color }, points));
  }
  const radius = Math.max(170, labels.length * 21);
  /** @param index - Dimension. @param r - Radius in scene units. @returns Radial plot coordinate. */
  function polar(index: number, r: number): Point {
    const angle = (2 * Math.PI * index) / labels.length;
    return { x: r * Math.sin(angle), y: -r * Math.cos(angle) };
  }
  if (radar) {
    for (let ring = 1; ring <= 4; ring++) {
      const vertices = labels.map((_, i) => polar(i, (radius * ring) / 4));
      path([...vertices, vertices[0]!], "#c1cbd9", 1);
    }
    labels.forEach((name, i) => {
      path([{ x: 0, y: 0 }, polar(i, radius)], "#c1cbd9", 1);
      const p = polar(i, radius + 65);
      label(name, p.x, p.y - 18);
      label(series.map((s) => s.values[i]).join(" / "), p.x, p.y + 4, 138, "#51637c");
    });
  } else {
    path(
      [
        { x: 0, y: zero },
        { x: step * labels.length, y: zero }
      ],
      "#8594ac",
      1
    );
    labels.forEach((name, i) => label(name, (i + 0.5) * step, 260, step - 6));
  }
  series.forEach(({ values, name, color }, column) => {
    if (series.length > 1)
      label(name, radar ? (column - (series.length - 1) / 2) * 128 : 64 + 128 * column, radar ? -radius - 150 : -82, 122, color);
    const width = (step * 0.8) / series.length;
    const points = values.map((value, i) =>
      radar
        ? polar(i, ((value - low) * radius) / span)
        : {
            x: (i + 0.5) * step + (lines ? 0 : (column - (series.length - 1) / 2) * width),
            y: zero - value * scale
          }
    );
    if (lines || radar) path(radar ? [...points, points[0]!] : points, color, 3);
    points.forEach(({ x, y }, i) => {
      const value = values[i]!,
        dot = lines || radar;
      const w = dot ? 10 : Math.min(66, width - 4);
      if (dot || value)
        result.push({
          ...createItem(dot ? "ellipse" : "rectangle", { x: x - w / 2, y: dot ? y - 5 : Math.min(zero, y) }),
          width: w,
          height: dot ? 10 : Math.max(0.5, Math.abs(value * scale)),
          roundness: null,
          strokeColor: "transparent",
          backgroundColor: value < 0 && series.length === 1 ? "#dd614c" : color
        });
      if (!radar)
        label(
          String(value),
          x + (lines ? (column - (series.length - 1) / 2) * width : 0),
          value < 0 ? y + 8 : y - 30,
          width,
          color
        );
    });
  });
  const group = uuid();
  return result.map((item) => ({ ...item, groupIds: [group] }));
}
