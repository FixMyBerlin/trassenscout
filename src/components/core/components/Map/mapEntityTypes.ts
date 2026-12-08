import type { LabelPositionEnum } from "@/src/prisma/generated/browser"
import type { GeometryByGeometryType } from "@/src/shared/geometry/geometrySchemas"

export type SubsectionMapEntity =
  | {
      id: number
      slug: string
      type: "LINE"
      geometry: GeometryByGeometryType<"LINE">
      labelPos: LabelPositionEnum
      subsectionStatus?: { style: "REGULAR" | "DASHED" } | null
    }
  | {
      id: number
      slug: string
      type: "POLYGON"
      geometry: GeometryByGeometryType<"POLYGON">
      labelPos: LabelPositionEnum
      subsectionStatus?: { style: "REGULAR" | "DASHED" } | null
    }

export type SubsectionMapEntities = SubsectionMapEntity[]

export type SubsubsectionMapEntity =
  | {
      id: number
      subsectionId: number
      slug: string
      type: "POINT"
      geometry: GeometryByGeometryType<"POINT">
      labelPos: LabelPositionEnum
      subsection: { slug: string }
      subsubsectionStatus?: { style: string } | null
      subsubsectionTask?: { title?: string | null } | null
      subTitle?: string | null
    }
  | {
      id: number
      subsectionId: number
      slug: string
      type: "LINE"
      geometry: GeometryByGeometryType<"LINE">
      labelPos: LabelPositionEnum
      subsection: { slug: string }
      subsubsectionStatus?: { style: string } | null
      subsubsectionTask?: { title?: string | null } | null
      subTitle?: string | null
    }
  | {
      id: number
      subsectionId: number
      slug: string
      type: "POLYGON"
      geometry: GeometryByGeometryType<"POLYGON">
      labelPos: LabelPositionEnum
      subsection: { slug: string }
      subsubsectionStatus?: { style: string } | null
      subsubsectionTask?: { title?: string | null } | null
      subTitle?: string | null
    }
