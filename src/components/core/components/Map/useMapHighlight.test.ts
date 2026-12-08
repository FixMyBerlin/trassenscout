// @vitest-environment jsdom

import { renderHook } from "@testing-library/react"
import type { MapLayerMouseEvent } from "react-map-gl/maplibre"
import { describe, expect, test, vi } from "vitest"
import { CLEAR_MAP_HIGHLIGHT } from "./mapHighlightState"
import { useMapHighlight } from "./useMapHighlight"

const canvas = document.createElement("canvas")
const map = { getCanvas: () => canvas }

const pointerEvent = (target: EventTarget, features: unknown[] = []) =>
  ({ target: map, originalEvent: { target }, features }) as unknown as MapLayerMouseEvent

const setup = () => {
  const syncHighlight = vi.fn()
  const { result } = renderHook(() => useMapHighlight(undefined, syncHighlight))
  return { handlers: result.current, syncHighlight }
}

describe("useMapHighlight", () => {
  test("clears the highlight when the pointer moves over an empty spot of the map", () => {
    const { handlers, syncHighlight } = setup()

    handlers.handleMouseMove(pointerEvent(canvas))

    expect(syncHighlight).toHaveBeenCalledWith(map, CLEAR_MAP_HIGHLIGHT)
  })

  test("keeps a label's highlight while the pointer moves over the label", () => {
    const { handlers, syncHighlight } = setup()

    handlers.handleMouseMove(pointerEvent(document.createElement("div")))

    expect(syncHighlight).not.toHaveBeenCalled()
  })

  test("keeps a label's highlight while the pointer crosses parts of the label", () => {
    const { handlers, syncHighlight } = setup()

    handlers.handleMouseLeave(pointerEvent(document.createElement("div")))

    expect(syncHighlight).not.toHaveBeenCalled()
  })

  test("clears the highlight when the pointer leaves the map", () => {
    const { handlers, syncHighlight } = setup()

    handlers.handleMouseLeave(pointerEvent(canvas))

    expect(syncHighlight).toHaveBeenCalledWith(map, CLEAR_MAP_HIGHLIGHT)
  })
})
