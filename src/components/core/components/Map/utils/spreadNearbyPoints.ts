type Dot = [number, number]

// MapLibre renders 512px tiles, so this matches screen pixels at integer zooms.
const TILE_SIZE_PX = 512
export const SPREAD_LEG_PX = 40
const SPREAD_LEAF_SPACING_PX = 36

const ANCHORS = [
  "right",
  "bottomRight",
  "bottom",
  "bottomLeft",
  "left",
  "topLeft",
  "top",
  "topRight",
] as const
type SpreadAnchor = (typeof ANCHORS)[number]

export type SpreadGroup<T> = {
  center: Dot
  members: { item: T; offset: Dot; anchor: SpreadAnchor }[]
}

const toWorldPixels = ([lng, lat]: Dot, zoom: number): Dot => {
  const size = TILE_SIZE_PX * 2 ** zoom
  const sinLat = Math.sin((lat * Math.PI) / 180)
  return [
    ((lng + 180) / 360) * size,
    (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * size,
  ]
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length

const anchorForOffset = ([dx, dy]: Dot) =>
  ANCHORS[(Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + ANCHORS.length) % ANCHORS.length]!

const spreadGroup = <T extends { position: Dot }>(
  members: { item: T; pixel: Dot }[],
): SpreadGroup<T> => {
  const centerPixel: Dot = [
    mean(members.map((m) => m.pixel[0])),
    mean(members.map((m) => m.pixel[1])),
  ]
  // Fan out in the order the points lie around their spot, starting at the first one's real direction.
  const byAngle = members
    .map((member) => ({
      ...member,
      angle: Math.atan2(member.pixel[1] - centerPixel[1], member.pixel[0] - centerPixel[0]),
    }))
    .sort((a, b) => a.angle - b.angle)
  const startAngle = byAngle[0]?.angle ?? 0
  const legPx = Math.max(SPREAD_LEG_PX, (members.length * SPREAD_LEAF_SPACING_PX) / (2 * Math.PI))

  return {
    center: [
      mean(members.map((m) => m.item.position[0])),
      mean(members.map((m) => m.item.position[1])),
    ],
    members: byAngle.map(({ item }, index) => {
      const angle = startAngle + (index * 2 * Math.PI) / members.length
      const offset: Dot = [Math.round(Math.cos(angle) * legPx), Math.round(Math.sin(angle) * legPx)]
      return { item, offset, anchor: anchorForOffset(offset) }
    }),
  }
}

/** Groups points closer than `radiusPx` at `zoom` and spreads each group around its center. */
export const spreadNearbyPoints = <T extends { position: Dot }>(
  items: T[],
  zoom: number,
  radiusPx: number,
) => {
  const pixels = items.map((item) => toWorldPixels(item.position, zoom))
  const taken = new Set<number>()
  const groups: SpreadGroup<T>[] = []

  pixels.forEach((seed, seedIndex) => {
    if (taken.has(seedIndex)) return
    const memberIndexes = pixels.flatMap((pixel, index) =>
      !taken.has(index) && Math.hypot(pixel[0] - seed[0], pixel[1] - seed[1]) < radiusPx
        ? [index]
        : [],
    )
    memberIndexes.forEach((index) => taken.add(index))
    if (memberIndexes.length < 2) return
    groups.push(
      spreadGroup(memberIndexes.map((index) => ({ item: items[index]!, pixel: pixels[index]! }))),
    )
  })

  return groups
}
