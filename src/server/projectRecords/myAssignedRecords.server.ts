import type { z } from "zod"
import { endpointAuth } from "@/src/server/auth/endpointAuth.server"
import { readableProjectWhere } from "@/src/server/authorization/readableProjectWhere.server"
import db from "@/src/server/db.server"
import type { GetMyAssignedRecordsSchema } from "./projectRecords.inputSchemas"
import { myOpenTaskWhere, projectRecordTaskWhere } from "./projectRecordVisibility.server"

const subsubsectionRelationSelect = { slug: true, subsection: { select: { slug: true } } } as const
const acquisitionAreaRelationSelect = {
  id: true,
  subsubsection: { select: subsubsectionRelationSelect },
  parcel: { select: { alkisParcelId: true } },
} as const

function directionWhere(
  direction: z.infer<typeof GetMyAssignedRecordsSchema>["direction"],
  userId: number,
) {
  if (direction === "byMe") return { assignedById: userId }
  if (direction === "toMe") return { assignedToId: userId }
  // Authorship survives a reassignment, assignedById does not: it moves to whoever reassigned last.
  if (direction === "createdByMe") return { userId }
  return {}
}

export async function countMyAssignedRecords(headers: Headers, projectSlug?: string) {
  const session = await endpointAuth.session(headers)
  const userId = Number(session.userId)

  return db.projectRecord.count({
    where: {
      ...myOpenTaskWhere(userId),
      project: readableProjectWhere(userId, session.role, projectSlug),
    },
  })
}

export async function getMyAssignedRecords(
  headers: Headers,
  input: z.infer<typeof GetMyAssignedRecordsSchema>,
) {
  const session = await endpointAuth.session(headers)
  const userId = Number(session.userId)

  const records = await db.projectRecord.findMany({
    where: {
      ...projectRecordTaskWhere,
      ...directionWhere(input.direction, userId),
      ...(input.editingState ? { editingState: input.editingState } : {}),
      project: readableProjectWhere(userId, session.role, input.projectSlug),
    },
    orderBy: [{ assignedAt: { sort: "desc", nulls: "last" } }, { date: "desc" }],
    select: {
      id: true,
      title: true,
      date: true,
      editingState: true,
      assignedAt: true,
      project: { select: { slug: true, landAcquisitionModuleEnabled: true } },
      subsubsection: { select: subsubsectionRelationSelect },
      subsubsections: { select: subsubsectionRelationSelect },
      acquisitionArea: { select: acquisitionAreaRelationSelect },
      acquisitionAreas: { select: acquisitionAreaRelationSelect },
      tags: { select: { id: true, title: true, color: true, description: true } },
      assignedTo: { select: { id: true, firstName: true, lastName: true, institution: true } },
      _count: { select: { uploads: true, projectRecordComments: true } },
    },
  })

  return records
}
