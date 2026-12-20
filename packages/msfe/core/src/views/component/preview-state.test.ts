// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { bindPreviewState } from "./preview-state";

/** @returns A preview frame whose image carries an inline display, as the diagram previews do. */
function frame() {
  const figure = document.createElement("figure"), image = document.createElement("img");
  image.style.display = "block"; figure.append(image); document.body.append(figure);
  return { figure, image, placeholder: () => figure.querySelector<HTMLElement>("[role=status]")! };
}

describe("bindPreviewState", () => {
  it("shows a placeholder instead of an image without a picture, then the picture once it loads", () => {
    const { figure, image, placeholder } = frame(), state = bindPreviewState(figure, image);
    state.loading();
    expect(image.style.display).toBe("none");
    expect(placeholder().style.display).toBe("flex");
    expect(figure.getAttribute("aria-busy")).toBe("true");
    expect(placeholder().textContent).toBe("正在加载预览…");
    expect(placeholder().querySelector("svg")).not.toBeNull();
    image.dispatchEvent(new Event("load"));
    expect(image.style.display).toBe("block");
    expect(placeholder().style.display).toBe("none");
  });

  it("replaces a picture that fails with a message, and shows nothing for empty content", () => {
    const { figure, image, placeholder } = frame(), state = bindPreviewState(figure, image);
    state.loading(); image.dispatchEvent(new Event("error"));
    expect(image.style.display).toBe("none");
    expect(placeholder().textContent).toBe("预览无法显示");
    state.empty();
    expect(placeholder().style.display).toBe("none");
    expect(image.style.display).toBe("none");
    state.destroy();
    expect(figure.querySelector("[role=status]")).toBeNull();
  });
});
