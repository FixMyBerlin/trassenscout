import { Marker } from "react-map-gl/maplibre"
import { subsubsectionColors } from "../colors/subsubsectionColors"
import type { SubsubsectionMapEntity } from "../mapEntityTypes"
import { useMarkerHighlight } from "../useMarkerHighlight"
import type { SpreadGroup } from "../utils/spreadNearbyPoints"
import { SubsubsectionLabel } from "./SubsubsectionMarkers"

export type SpreadItem = { subsubsection: SubsubsectionMapEntity; position: [number, number] }

type SelectHandler = (props: {
  subsectionSlug: string
  subsubsectionSlug: string
  edit: boolean
}) => void

type Props = {
  groups: SpreadGroup<SpreadItem>[]
  pageSubsectionSlug: string | null
  selectedSubsubsectionSlug?: string
  dimmedSlugs: Set<string>
  onSelect: SelectHandler
}

const leafStyles = {
  default: { zIndex: 5 },
  highlighted: { zIndex: 10 },
} as const

type SpreadLeafProps = Omit<Props, "groups"> & {
  center: [number, number]
  member: SpreadGroup<SpreadItem>["members"][number]
}

const SpreadLeaf = ({
  center,
  member,
  pageSubsectionSlug,
  selectedSubsubsectionSlug,
  dimmedSlugs,
  onSelect,
}: SpreadLeafProps) => {
  const { subsubsection } = member.item
  const [dx, dy] = member.offset
  const isSelected = subsubsection.slug === selectedSubsubsectionSlug
  const dimmed = dimmedSlugs.has(subsubsection.slug)
  const { isHighlighted, handleMouseEnter, handleMouseLeave } = useMarkerHighlight(
    "subsubsection",
    subsubsection.slug,
  )
  const color =
    isSelected || isHighlighted
      ? subsubsectionColors.point.selected
      : subsubsection.subsubsectionStatus?.style === "GREEN"
        ? subsubsectionColors.point.green
        : subsubsectionColors.point.default
  // Same size as the canvas circles: radius 10 + stroke 3, or 6 + 2 when dimmed.
  const dotRadiusPx = dimmed ? 8 : 13
  const legStart = dotRadiusPx / Math.hypot(dx, dy)

  return (
    <Marker
      longitude={center[0]}
      latitude={center[1]}
      anchor="center"
      offset={member.offset}
      style={isSelected || isHighlighted ? leafStyles.highlighted : leafStyles.default}
      onClick={(e) => {
        onSelect({
          subsectionSlug: subsubsection.subsection.slug,
          subsubsectionSlug: subsubsection.slug,
          edit: e.originalEvent.altKey,
        })
      }}
    >
      <div className="relative">
        <svg
          aria-hidden
          width={1}
          height={1}
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
        >
          <line
            x1={-dx * legStart}
            y1={-dy * legStart}
            x2={-dx}
            y2={-dy}
            strokeWidth={1.5}
            className="stroke-gray-800"
          />
        </svg>
        <div
          className="absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full"
          style={{
            width: dotRadiusPx * 2,
            height: dotRadiusPx * 2,
            borderWidth: dimmed ? 2 : 3,
            borderColor: color,
            backgroundColor: `${color}4d`,
          }}
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        />
        <SubsubsectionLabel
          subsubsection={subsubsection}
          anchor={member.anchor}
          pageSubsectionSlug={pageSubsectionSlug}
          selected={isSelected}
          dimmed={dimmed}
        />
      </div>
    </Marker>
  )
}

export const SubsubsectionSpreadMarkers = ({ groups, ...leafProps }: Props) => {
  return (
    <>
      {groups.flatMap((group) =>
        group.members.map((member) => (
          <SpreadLeaf
            key={member.item.subsubsection.id}
            center={group.center}
            member={member}
            {...leafProps}
          />
        )),
      )}
    </>
  )
}
