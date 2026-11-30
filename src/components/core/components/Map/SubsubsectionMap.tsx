import { useNavigate } from "@tanstack/react-router"
import { featureCollection, point } from "@turf/helpers"
import type { Point } from "geojson"
import type { GeoJSONSource, MapGeoJSONFeature } from "maplibre-gl"
import { useEffect, useEffectEvent, useState } from "react"
import { MapLayerMouseEvent, type MapProps, useMap } from "react-map-gl/maplibre"
import { BaseMap } from "./BaseMap"
import { getLineEndPointsLayerId } from "./layers/LineEndPointsLayer"
import {
  getSubsectionHullOtherFillLayerId,
  SubsectionHullsLayer,
} from "./layers/SubsectionHullsLayer"
import {
  SUBSUBSECTION_CLUSTER_INTERACTIVE_LAYER_IDS,
  SUBSUBSECTION_CLUSTER_MAX_ZOOM,
  SUBSUBSECTION_CLUSTER_RADIUS_PX,
  SUBSUBSECTION_CLUSTER_SOURCE_ID,
  SubsubsectionClustersLayer,
} from "./layers/SubsubsectionClustersLayer"
import { getUnifiedLayerId } from "./layers/UnifiedFeaturesLayer"
import { useMapLoaded } from "./map-loaded-store"
import type { SubsectionMapEntity as TGetSubsection } from "./mapEntityTypes"
import type { SubsubsectionMapEntity as SubsubsectionWithPosition } from "./mapEntityTypes"
import { MapFooter } from "./MapFooter"
import { SUBSECTION_LABEL_MIN_ZOOM } from "./markers/SubsectionMarkers"
import { SubsubsectionMarkers } from "./markers/SubsubsectionMarkers"
import { type SpreadItem, SubsubsectionSpreadMarkers } from "./markers/SubsubsectionSpreadMarkers"
import { getStaticOverlayForProject } from "./staticOverlay/getStaticOverlayForProject"
import { subsectionLegendConfig } from "./SubsectionSubsubsectionMap.legendConfig"
import { TildaInfraLegend } from "./tildaInfra/TildaInfraLegend"
import { geometriesBbox } from "./utils/bboxHelpers"
import { getLabelPosition } from "./utils/getLabelPosition"
import { getSubsectionFeatures } from "./utils/getSubsectionFeatures"
import { getSubsubsectionFeatures } from "./utils/getSubsubsectionFeatures"
import { mergeFeatureCollections } from "./utils/mergeFeatureCollections"
import { type SpreadGroup, spreadNearbyPoints } from "./utils/spreadNearbyPoints"

const MAP_ID = "mainMap"

const FIT_BOUNDS_MAX_ZOOM = 17
// Past the last cluster zoom, points still too close to tell apart are spread out instead.
const SPREAD_MIN_ZOOM = SUBSUBSECTION_CLUSTER_MAX_ZOOM + 1

// On a Maßnahme page everything except the selected one and the points spread with it steps back.
const getDimmedSlugs = (
  subsubsections: SubsubsectionWithPosition[],
  selectedSlug: string | undefined,
  selectedSpreadGroup: SpreadGroup<SpreadItem> | undefined,
) =>
  new Set(
    selectedSlug
      ? subsubsections
          .map((subsub) => subsub.slug)
          .filter(
            (slug) =>
              slug !== selectedSlug &&
              !selectedSpreadGroup?.members.some(
                (member) => member.item.subsubsection.slug === slug,
              ),
          )
      : [],
  )

const canClusterSubsubsections = (subsubsections: SubsubsectionWithPosition[]) =>
  subsubsections.length > 0 &&
  subsubsections.every((subsubsection) => subsubsection.type === "POINT")

type Props = {
  projectSlug: string
  subsectionSlug: string
  subsections: TGetSubsection[]
  selectedSubsection: TGetSubsection
  subsubsections: SubsubsectionWithPosition[]
  selectedSubsubsectionSlug?: string
  clusterSubsubsections?: boolean
  classHeight?: string
}

export const SubsubsectionMap = ({
  projectSlug,
  subsectionSlug: pageSubsectionSlug,
  subsections,
  selectedSubsection,
  subsubsections,
  selectedSubsubsectionSlug,
  clusterSubsubsections = false,
  classHeight,
}: Props) => {
  const navigate = useNavigate()
  const { mainMap } = useMap()
  const mapLoaded = useMapLoaded(MAP_ID)
  const [zoom, setZoom] = useState<number | null>(null)
  // Slugs of points the cluster engine currently leaves ungrouped. Those render
  // as DOM markers (styled tooltip); grouped points stay as cluster blobs.
  const [unclusteredSlugs, setUnclusteredSlugs] = useState<Set<string>>(() => new Set())

  const filteredSubsubsections = subsubsections.filter(
    (subsub) => subsub.subsectionId === selectedSubsection.id,
  )
  const dotMode = zoom === null ? null : zoom < SUBSECTION_LABEL_MIN_ZOOM
  const spreadZoom = zoom !== null && zoom >= SPREAD_MIN_ZOOM ? zoom : null
  const clusterMode =
    clusterSubsubsections &&
    zoom !== null &&
    spreadZoom === null &&
    canClusterSubsubsections(filteredSubsubsections)

  type HandleSelectProps = {
    subsectionSlug: string
    subsubsectionSlug?: string
    edit: boolean
  }
  const handleSelect = ({ subsectionSlug, subsubsectionSlug, edit }: HandleSelectProps) => {
    if (!projectSlug) return
    void navigate({
      to: edit
        ? subsubsectionSlug
          ? "/$projectSlug/abschnitte/$subsectionSlug/fuehrung/$subsubsectionSlug/edit"
          : "/$projectSlug/abschnitte/$subsectionSlug/edit"
        : subsubsectionSlug
          ? "/$projectSlug/abschnitte/$subsectionSlug/fuehrung/$subsubsectionSlug"
          : "/$projectSlug/abschnitte/$subsectionSlug",
      params: {
        projectSlug,
        subsectionSlug,
        ...(subsubsectionSlug ? { subsubsectionSlug } : {}),
      },
    })
  }

  const handleClusterClick = (event: MapLayerMouseEvent, feature: MapGeoJSONFeature) => {
    const clusterIdValue = feature.properties?.cluster_id
    const clusterId = typeof clusterIdValue === "number" ? clusterIdValue : Number(clusterIdValue)

    if (!Number.isFinite(clusterId) || feature.geometry.type !== "Point") return false
    const coordinates = (feature.geometry as Point).coordinates
    const longitude = coordinates[0]
    const latitude = coordinates[1]
    if (longitude == null || latitude == null) return false

    const source = event.target.getSource(SUBSUBSECTION_CLUSTER_SOURCE_ID)
    if (!source || !("getClusterExpansionZoom" in source)) return false

    void (source as GeoJSONSource)
      .getClusterExpansionZoom(clusterId)
      .then((zoom) => {
        event.target.easeTo({
          center: [longitude, latitude],
          zoom,
          duration: 350,
        })
      })
      .catch((error: unknown) => {
        // Cluster ids are invalidated whenever the source data changes; a stale
        // click just means "no zoom happened" and must not break the map.
        console.warn("getClusterExpansionZoom failed", error)
      })

    return true
  }

  const handleClickMap = (event: MapLayerMouseEvent) => {
    const features = event.features ?? []
    const clusterFeature = features.find((feature) => feature.properties?.cluster_id != null)
    if (clusterFeature && handleClusterClick(event, clusterFeature)) return

    // Prefer the more specific subsubsection hit over enclosing subsection hulls.
    const subsubsectionFeature = features.find((feature) => feature.properties?.subsubsectionSlug)
    const subsectionFeature =
      subsubsectionFeature ?? features.find((feature) => feature.properties?.subsectionSlug)
    const subsectionSlug = subsectionFeature?.properties?.subsectionSlug
    const subsubsectionSlug = subsubsectionFeature?.properties?.subsubsectionSlug

    // Handle subsection click (when subsectionSlug exists but no subsubsectionSlug)
    if (subsectionSlug && !subsubsectionSlug) {
      // Skip if clicking the selected subsection
      if (subsectionSlug === selectedSubsection.slug) return

      handleSelect({ subsectionSlug, edit: event.originalEvent?.altKey })
      return
    }

    // Handle subsubsection click
    if (subsectionSlug && subsubsectionSlug) {
      handleSelect({ subsectionSlug, subsubsectionSlug, edit: event.originalEvent?.altKey })
    }
  }

  const handleMoveEnd: NonNullable<MapProps["onMoveEnd"]> = (event) => {
    setZoom(event.viewState.zoom)
  }

  const handleLoad: NonNullable<MapProps["onLoad"]> = (event) => {
    setZoom(event.target.getZoom())
  }

  // Track which points the cluster engine leaves ungrouped at the current view,
  // so we render DOM markers for exactly those. Read on `idle`: a clustered
  // GeoJSON source recomputes its cluster tiles on every zoom, and
  // `querySourceFeatures` only sees *loaded* tiles — `moveend`/`sourcedata` fire
  // before the new-zoom tiles are ready and return the previous zoom's clustering
  // (markers lag a zoom level). `idle` fires only once all tiles for the current
  // view have loaded, which is exactly when the query is reliable.
  const handleIdle: NonNullable<MapProps["onIdle"]> = (event) => {
    if (!clusterMode) return

    const map = event.target
    if (!map.getSource(SUBSUBSECTION_CLUSTER_SOURCE_ID)) return

    const features = map.querySourceFeatures(SUBSUBSECTION_CLUSTER_SOURCE_ID, {
      filter: ["!", ["has", "point_count"]],
    })
    const next = new Set<string>()
    for (const feature of features) {
      const slug = feature.properties?.subsubsectionSlug
      if (typeof slug === "string") next.add(slug)
    }

    setUnclusteredSlugs((prev) => {
      // Keep the previous Set identity when unchanged so markers don't churn.
      if (prev.size === next.size && [...next].every((slug) => prev.has(slug))) return prev
      return next
    })
  }

  const filteredGeometries = filteredSubsubsections.map((s) => s.geometry)
  const subsubsectionClusterPoints = clusterMode
    ? featureCollection(
        filteredSubsubsections.map((subsubsection) =>
          point(getLabelPosition(subsubsection.geometry, subsubsection.labelPos), {
            subsectionSlug: subsubsection.subsection.slug,
            subsubsectionSlug: subsubsection.slug,
            featureId: subsubsection.slug,
          }),
        ),
      )
    : undefined
  const clusterLayersVisible = (subsubsectionClusterPoints?.features.length ?? 0) > 0
  const selectedSubsubsection = selectedSubsubsectionSlug
    ? filteredSubsubsections.find((subsub) => subsub.slug === selectedSubsubsectionSlug)
    : undefined
  const mapBbox = selectedSubsubsection
    ? geometriesBbox([selectedSubsubsection.geometry])
    : geometriesBbox([selectedSubsection.geometry, ...filteredGeometries])
  // stable string key so the effect reacts to the bbox's values, not identity
  // (tanstack query recreates the geometry arrays on every window-focus refetch)
  const mapBboxKey = mapBbox.join(",")

  const flyToSelectedSubsubsection = useEffectEvent(function flyToSelectedSubsubsection() {
    if (!mainMap || !mapLoaded) return
    mainMap.fitBounds(mapBbox, {
      padding: 60,
      maxZoom: FIT_BOUNDS_MAX_ZOOM,
      duration: 1000,
      linear: false,
    })
  })

  // pan/zoom whenever the target bounds change (subsection change, subsubsection
  // change, map click, marker click, or route navigation)
  useEffect(
    function panMapToSelectedSubsubsection() {
      flyToSelectedSubsubsection()
    },
    [mapLoaded, mapBboxKey],
  )

  const { lines: subsectionLines, polygons: subsectionPolygons } = getSubsectionFeatures({
    subsections,
    highlight: "currentSubsection",
    selectedSubsectionSlug: selectedSubsection.slug,
  })

  const {
    lines: subsubsectionLines,
    points: allSubsubsectionPoints,
    polygons: subsubsectionPolygons,
    lineEndPoints: subsubsectionLineEndPoints,
  } = getSubsubsectionFeatures({
    subsubsections: filteredSubsubsections,
    selectedSubsubsectionSlug: selectedSubsubsectionSlug ?? null,
  })

  const spreadItems: SpreadItem[] = filteredSubsubsections.flatMap((subsubsection) =>
    subsubsection.geometry.type === "Point"
      ? [{ subsubsection, position: subsubsection.geometry.coordinates as [number, number] }]
      : [],
  )
  const spreadGroups =
    spreadZoom === null
      ? []
      : spreadNearbyPoints(spreadItems, spreadZoom, SUBSUBSECTION_CLUSTER_RADIUS_PX)
  const isSpread = (slug: string) =>
    spreadGroups.some((group) =>
      group.members.some((member) => member.item.subsubsection.slug === slug),
    )
  const selectedSpreadGroup = spreadGroups.find((group) =>
    group.members.some((member) => member.item.subsubsection.slug === selectedSubsubsectionSlug),
  )
  const dimmedSlugs = getDimmedSlugs(
    filteredSubsubsections,
    selectedSubsubsectionSlug,
    selectedSpreadGroup,
  )

  const subsubsectionPoints = featureCollection(
    allSubsubsectionPoints.features.filter(
      (feature) => !isSpread(feature.properties.subsubsectionSlug),
    ),
  )

  // Merge lines, polygons, and points into unified features
  const unifiedSubsubsectionFeatures = mergeFeatureCollections(
    subsubsectionLines,
    subsubsectionPolygons,
    subsubsectionPoints,
  )

  const markerSubsubsections = (
    clusterMode
      ? filteredSubsubsections.filter((subsub) => unclusteredSlugs.has(subsub.slug))
      : filteredSubsubsections
  ).filter((subsub) => !isSpread(subsub.slug))

  // Set selected and dimmed state via setFeatureState when selection changes
  useEffect(
    function synchronizeSelectionFeatureState() {
      if (!mainMap || !mapLoaded || clusterMode) return

      const map = mainMap.getMap()
      const suffix = "_subsubsection"
      const unifiedSourceId = getUnifiedLayerId(suffix)
      const endPointsSourceId = getLineEndPointsLayerId(suffix)
      const hasUnifiedSource = Boolean(map.getSource(unifiedSourceId))
      const hasEndPointsSource = Boolean(map.getSource(endPointsSourceId))
      const lineEndPointFeatures = subsubsectionLineEndPoints.features

      // Reset all selected states first, applying dimmed in the same pass
      // All features in BaseMap are subsubsections (subsection features are handled by hulls)
      if (hasUnifiedSource && unifiedSubsubsectionFeatures) {
        unifiedSubsubsectionFeatures.features.forEach((f) => {
          const featureId = f.properties?.featureId
          if (featureId) {
            map.setFeatureState(
              { source: unifiedSourceId, id: featureId },
              { selected: false, dimmed: dimmedSlugs.has(f.properties?.subsubsectionSlug ?? "") },
            )
          }
        })
      }
      if (hasEndPointsSource && lineEndPointFeatures.length) {
        lineEndPointFeatures.forEach((f) => {
          const featureId = f.properties?.featureId
          if (featureId) {
            map.setFeatureState({ source: endPointsSourceId, id: featureId }, { selected: false })
          }
        })
      }

      // Set selected state for current selection (subsubsectionSlug uniquely identifies the subsubsection)
      if (selectedSubsubsectionSlug && hasUnifiedSource && unifiedSubsubsectionFeatures) {
        const slug = selectedSubsubsectionSlug

        // Set selected on all unified features matching the slug
        unifiedSubsubsectionFeatures.features.forEach((f) => {
          const props = f.properties as { subsubsectionSlug?: string; featureId?: string } | null
          if (props && props.subsubsectionSlug === slug) {
            const id = props.featureId
            if (id) {
              map.setFeatureState({ source: unifiedSourceId, id }, { selected: true })
            }
          }
        })

        // Set selected on line endpoints for this line
        if (hasEndPointsSource) {
          lineEndPointFeatures
            .filter((ep) => ep.properties?.subsubsectionSlug === slug)
            .forEach((ep) => {
              const id = ep.properties?.featureId
              if (id) {
                map.setFeatureState({ source: endPointsSourceId, id }, { selected: true })
              }
            })
        }
      }
    },
    [
      mainMap,
      mapLoaded,
      clusterMode,
      selectedSubsubsectionSlug,
      dimmedSlugs,
      unifiedSubsubsectionFeatures,
      subsubsectionLineEndPoints,
    ],
  )

  return (
    <div className={classHeight ? "flex min-h-0 flex-1 flex-col" : undefined}>
      <BaseMap
        id={MAP_ID}
        initialViewState={{
          bounds: mapBbox,
          fitBoundsOptions: { padding: 60, maxZoom: FIT_BOUNDS_MAX_ZOOM },
        }}
        onClick={handleClickMap}
        interactiveLayerIds={[
          getSubsectionHullOtherFillLayerId("_subsubsection"),
          ...(clusterLayersVisible ? SUBSUBSECTION_CLUSTER_INTERACTIVE_LAYER_IDS : []),
        ]}
        lines={subsubsectionLines?.features.length ? subsubsectionLines : undefined}
        polygons={subsubsectionPolygons?.features.length ? subsubsectionPolygons : undefined}
        points={clusterMode ? undefined : subsubsectionPoints}
        lineEndPoints={
          subsubsectionLineEndPoints?.features.length ? subsubsectionLineEndPoints : undefined
        }
        selectableLayerIdSuffix="_subsubsection"
        colorSchema="subsubsection"
        staticOverlay={getStaticOverlayForProject(projectSlug)}
        tildaInfraLayer="interactive"
        onLoad={handleLoad}
        onMoveEnd={handleMoveEnd}
        onIdle={handleIdle}
        classHeight={classHeight}
      >
        <SubsectionHullsLayer
          lines={subsectionLines}
          polygons={subsectionPolygons}
          layerIdSuffix="_subsubsection"
        />
        <SubsubsectionClustersLayer points={subsubsectionClusterPoints} />
        {/* In cluster mode, only ungrouped points get a DOM marker (grouped ones
            are cluster blobs); dotMode is forced off so the tooltip is shown. */}
        <SubsubsectionMarkers
          subsubsections={markerSubsubsections}
          dotMode={clusterMode ? false : dotMode}
          pageSubsectionSlug={pageSubsectionSlug}
          selectedSubsubsectionSlug={selectedSubsubsectionSlug}
          dimmedSlugs={dimmedSlugs}
          onSelect={handleSelect}
        />
        <SubsubsectionSpreadMarkers
          groups={spreadGroups}
          pageSubsectionSlug={pageSubsectionSlug}
          selectedSubsubsectionSlug={selectedSubsubsectionSlug}
          dimmedSlugs={dimmedSlugs}
          onSelect={handleSelect}
        />
      </BaseMap>
      <MapFooter legendItemsConfig={subsectionLegendConfig} pinned={Boolean(classHeight)}>
        <TildaInfraLegend mapId={MAP_ID} />
      </MapFooter>
    </div>
  )
}
