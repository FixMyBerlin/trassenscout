import { describe, expect, test } from "vitest"
import { SPREAD_LEG_PX, spreadNearbyPoints } from "./spreadNearbyPoints"

type Dot = [number, number]

const RADIUS_PX = 64
const origin: Dot = [13.1973, 52.65508]

const metersEast = ([lng, lat]: Dot, meters: number): Dot => [
  lng + meters / (111_320 * Math.cos((lat * Math.PI) / 180)),
  lat,
]
const metersNorth = ([lng, lat]: Dot, meters: number): Dot => [lng, lat + meters / 110_574]

const membersById = (items: { id: string; position: Dot }[], zoom: number) => {
  const [group] = spreadNearbyPoints(items, zoom, RADIUS_PX)
  return new Map(group?.members.map((member) => [member.item.id, member]))
}

const expectOffset = (offset: Dot | undefined, [dx, dy]: Dot) => {
  expect(offset?.[0]).toBeCloseTo(dx, 5)
  expect(offset?.[1]).toBeCloseTo(dy, 5)
}

describe("spreadNearbyPoints", () => {
  test("leaves points alone that are farther apart than the radius", () => {
    const items = [
      { id: "a", position: origin },
      { id: "b", position: metersEast(origin, 100) },
    ]

    expect(spreadNearbyPoints(items, 17, RADIUS_PX)).toEqual([])
  })

  test("groups only the points closer than the radius, around their midpoint", () => {
    const east = metersEast(origin, 4)
    const items = [
      { id: "a", position: origin },
      { id: "far", position: metersEast(origin, 100) },
      { id: "b", position: east },
    ]

    const groups = spreadNearbyPoints(items, 17, RADIUS_PX)

    expect(groups).toHaveLength(1)
    expect(groups[0]?.members.map((member) => member.item.id).sort()).toEqual(["a", "b"])
    expect(groups[0]?.center[0]).toBeCloseTo((origin[0] + east[0]) / 2, 9)
    expect(groups[0]?.center[1]).toBeCloseTo(origin[1], 9)
  })

  test("stops grouping once zoomed in far enough to tell the points apart", () => {
    const items = [
      { id: "a", position: origin },
      { id: "b", position: metersEast(origin, 4) },
    ]

    expect(spreadNearbyPoints(items, 20, RADIUS_PX)).toEqual([])
  })

  test("keeps a western and an eastern point on their own side", () => {
    const members = membersById(
      [
        { id: "west", position: origin },
        { id: "east", position: metersEast(origin, 4) },
      ],
      17,
    )

    expectOffset(members.get("west")?.offset, [-SPREAD_LEG_PX, 0])
    expectOffset(members.get("east")?.offset, [SPREAD_LEG_PX, 0])
    expect(members.get("west")?.anchor).toBe("left")
    expect(members.get("east")?.anchor).toBe("right")
  })

  test("puts the northern point above with its label on top", () => {
    const members = membersById(
      [
        { id: "south", position: origin },
        { id: "north", position: metersNorth(origin, 4) },
      ],
      17,
    )

    expectOffset(members.get("north")?.offset, [0, -SPREAD_LEG_PX])
    expectOffset(members.get("south")?.offset, [0, SPREAD_LEG_PX])
    expect(members.get("north")?.anchor).toBe("top")
    expect(members.get("south")?.anchor).toBe("bottom")
  })

  test("fans out points at the very same spot in different directions", () => {
    const members = [
      ...membersById(
        ["a", "b", "c"].map((id) => ({ id, position: origin })),
        17,
      ).values(),
    ]

    expect(members).toHaveLength(3)
    expect(new Set(members.map((member) => member.anchor)).size).toBe(3)
    for (const { offset } of members) {
      expect(Math.abs(Math.hypot(...offset) - SPREAD_LEG_PX)).toBeLessThan(1)
    }
  })
})
