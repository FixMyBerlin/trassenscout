import type { ComponentProps } from "react"
import { Marker } from "react-map-gl/maplibre"
import { twJoin } from "tailwind-merge"
import { TitleLabel } from "../Labels/TitleLabel"
import type { SubsubsectionMapEntity as SubsubsectionWithPosition } from "../mapEntityTypes"
import { useIsMapHighlighted } from "../mapHighlightContext"
import { TipMarker } from "../TipMarker"
import { getLabelPosition } from "../utils/getLabelPosition"

const markerStyles = {
  default: { zIndex: 0 },
  highlighted: { zIndex: 10 },
} as const
const dotModeMarkerSizeClass = "h-5 w-5"

type SelectHandler = (props: {
  subsectionSlug: string
  subsubsectionSlug: string
  edit: boolean
}) => void

type Props = {
  subsubsections: SubsubsectionWithPosition[]
  dotMode: boolean | null
  pageSubsectionSlug: string | null
  selectedSubsubsectionSlug?: string
  dimmedSlugs: Set<string>
  onSelect: SelectHandler
}

type SubsubsectionLabelProps = {
  subsubsection: SubsubsectionWithPosition
  anchor: ComponentProps<typeof TipMarker>["anchor"]
  pageSubsectionSlug: string | null
  selected: boolean
  dimmed: boolean
}

export const SubsubsectionLabel = ({
  subsubsection,
  anchor,
  pageSubsectionSlug,
  selected,
  dimmed,
}: SubsubsectionLabelProps) => {
  const isHighlighted = useIsMapHighlighted("subsubsection", subsubsection.slug)

  return (
    <TipMarker
      anchor={anchor}
      className={
        subsubsection.subsection.slug === pageSubsectionSlug
          ? "opacity-100"
          : "opacity-50 hover:opacity-100"
      }
      slug={subsubsection.slug}
      highlightLevel="subsubsection"
      highlightVariant="filled"
      selected={selected}
    >
      <TitleLabel
        slug={subsubsection.slug}
        title={subsubsection.subTitle?.trim() || undefined}
        highlighted={isHighlighted}
        selected={selected}
        muted={dimmed}
      />
    </TipMarker>
  )
}

type SubsubsectionMarkerProps = {
  subsubsection: SubsubsectionWithPosition
  dotMode: boolean
  pageSubsectionSlug: string | null
  selectedSubsubsectionSlug?: string
  dimmed: boolean
  onSelect: SelectHandler
}

const SubsubsectionMarker = ({
  subsubsection,
  dotMode,
  pageSubsectionSlug,
  selectedSubsubsectionSlug,
  dimmed,
  onSelect,
}: SubsubsectionMarkerProps) => {
  const [longitude, latitude] = getLabelPosition(subsubsection.geometry, subsubsection.labelPos)
  const isHighlighted = useIsMapHighlighted("subsubsection", subsubsection.slug)
  const isSelected = subsubsection.slug === selectedSubsubsectionSlug
  const shouldShowLabel = !dotMode || isHighlighted || isSelected
  const label = (
    <SubsubsectionLabel
      subsubsection={subsubsection}
      anchor={subsubsection.labelPos}
      pageSubsectionSlug={pageSubsectionSlug}
      selected={isSelected}
      dimmed={dimmed}
    />
  )

  return (
    <Marker
      longitude={longitude as number}
      latitude={latitude as number}
      anchor="center"
      style={isHighlighted || isSelected ? markerStyles.highlighted : markerStyles.default}
      onClick={(e) => {
        onSelect({
          subsectionSlug: subsubsection.subsection.slug,
          subsubsectionSlug: subsubsection.slug,
          edit: e.originalEvent.altKey,
        })
      }}
    >
      <div className={twJoin("group relative", dotMode && dotModeMarkerSizeClass)}>
        {shouldShowLabel ? (
          dotMode ? (
            <div className="absolute top-1/2 left-1/2">{label}</div>
          ) : (
            label
          )
        ) : null}
      </div>
    </Marker>
  )
}

export const SubsubsectionMarkers = ({
  subsubsections,
  dotMode,
  pageSubsectionSlug,
  selectedSubsubsectionSlug,
  dimmedSlugs,
  onSelect,
}: Props) => {
  if (dotMode === null) return null

  return (
    <>
      {subsubsections.map((subsub) => (
        <SubsubsectionMarker
          key={subsub.id}
          subsubsection={subsub}
          dotMode={dotMode}
          pageSubsectionSlug={pageSubsectionSlug}
          selectedSubsubsectionSlug={selectedSubsubsectionSlug}
          dimmed={dimmedSlugs.has(subsub.slug)}
          onSelect={onSelect}
        />
      ))}
    </>
  )
}
