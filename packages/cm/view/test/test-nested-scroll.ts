import { afterEach, describe, expect, it, vi } from "vitest"
import { scrollNestedIntoView } from "../src/dom"

describe("scrollNestedIntoView", () => {
  afterEach(() => { document.body.innerHTML = "" })

  /** @returns Content element holding a horizontally scrollable box around a text node. */
  function setup() {
    const content = document.createElement("div"), box = document.createElement("div"), text = document.createTextNode("long line")
    box.style.overflowX = "auto"
    box.appendChild(text); content.appendChild(box); document.body.appendChild(content)
    Object.defineProperty(box, "scrollWidth", { value: 1500 })
    Object.defineProperty(box, "clientWidth", { value: 800 })
    Object.defineProperty(box, "offsetWidth", { value: 800 })
    vi.spyOn(box, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 0, 800, 40))
    return { content, box, text }
  }

  it("scrolls a nested container so a caret past its right edge becomes visible", () => {
    const { content, box, text } = setup()
    const moved = scrollNestedIntoView(content, text, { left: 1400, right: 1401, top: 10, bottom: 30 }, 4)
    expect(moved).toBe(true)
    expect(box.scrollLeft).toBe(505)
  })

  it("leaves a container alone when the caret is already inside its visible area", () => {
    const { content, box, text } = setup()
    expect(scrollNestedIntoView(content, text, { left: 500, right: 501, top: 10, bottom: 30 }, 4)).toBe(false)
    expect(box.scrollLeft).toBe(0)
  })
})
