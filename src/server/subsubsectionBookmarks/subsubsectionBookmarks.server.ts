import type { z } from "zod"
import {
  MembershipRoleEnum,
  ProjectRecordEditingState,
  UserRoleEnum,
} from "@/src/prisma/generated/browser"
import { endpointAuth } from "@/src/server/auth/endpointAuth.server"
import { viewerRoles } from "@/src/server/authorization/constants"
import { readableProjectWhere } from "@/src/server/authorization/readableProjectWhere.server"
import db from "@/src/server/db.server"
import {
  getUserRedactionContext,
  loadUserRedactionContexts,
  serializeProjectUser,
} from "@/src/server/memberships/redactFormerProjectMemberUser.server"
import { projectRecordTaskWhere } from "@/src/server/projectRecords/projectRecordVisibility.server"
import {
  countVisibleProjectRecordsBySubsubsection,
  mapSubsubsectionListRows,
  subsubsectionListRowInclude,
} from "@/src/server/subsubsections/subsubsections.server"
import { NotFoundError } from "@/src/shared/auth/errors"
import type {
  GetMyBookmarkedSubsubsectionsSchema,
  GetSubsubsectionBookmarkSchema,
  SetSubsubsectionBookmarkSchema,
} from "./subsubsectionBookmarks.inputSchemas"

function myBookmarksWhere(userId: number, role: string, projectSlug: string | undefined) {
  return {
    bookmarks: { some: { userId } },
    subsection: {
      project: { ...readableProjectWhere(userId, role, projectSlug), bookmarksEnabled: true },
    },
  }
}

/**
 * Across all projects the user may read, newest activity first.
 * Only this list names who last edited a Maßnahme ("zuletzt bearbeitet"), for all project members.
 */
export async function getMyBookmarkedSubsubsections(
  headers: Headers,
  input: z.infer<typeof GetMyBookmarkedSubsubsectionsSchema> = {},
) {
  const session = await endpointAuth.session(headers)
  const userId = Number(session.userId)
  const isAdmin = session.role === UserRoleEnum.ADMIN

  const subsubsections = await db.subsubsection.findMany({
    where: myBookmarksWhere(userId, session.role, input.projectSlug),
    orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
    ...(input.limit ? { take: input.limit } : {}),
    include: {
      ...subsubsectionListRowInclude,
      updatedBy: { select: { id: true, firstName: true, lastName: true } },
      subsection: {
        select: {
          id: true,
          slug: true,
          project: {
            select: {
              id: true,
              slug: true,
              aiEnabled: true,
              memberships: { where: { userId }, select: { role: true } },
            },
          },
        },
      },
    },
  })

  const projects = new Map(
    subsubsections.map(({ subsection }) => [subsection.project.id, subsection.project]),
  )
  const projectIds = [...projects.keys()]
  const subsubsectionIds = subsubsections.map(({ id }) => id)
  const scopes = [...projects.values()].map((project) => ({
    projectId: project.id,
    aiEnabled: project.aiEnabled,
    // Global admins may edit everywhere; members see what their own role allows.
    membershipRole: isAdmin ? null : (project.memberships[0]?.role ?? MembershipRoleEnum.VIEWER),
  }))
  const [redactionContexts, projectRecordCounts, openTaskCounts] = await Promise.all([
    loadUserRedactionContexts(projectIds, session.role, userId),
    countVisibleProjectRecordsBySubsubsection(subsubsectionIds, scopes),
    // Aufgaben as in the dashboard tab: assigned to me and still open.
    countVisibleProjectRecordsBySubsubsection(subsubsectionIds, scopes, {
      ...projectRecordTaskWhere,
      assignedToId: userId,
      editingState: ProjectRecordEditingState.PENDING,
    }),
  ])

  const rows = mapSubsubsectionListRows(subsubsections, {
    redactionContextFor: (row) =>
      getUserRedactionContext(redactionContexts, row.subsection.project.id),
    projectRecordCounts,
  })

  return rows.map((row, index) => {
    const { subsection, updatedBy } = subsubsections[index]!
    const { id, slug, project } = subsection
    return {
      ...row,
      openTaskCount: openTaskCounts.get(row.id) ?? 0,
      subsection: { id, slug },
      project: { slug: project.slug },
      updatedBy: serializeProjectUser(
        updatedBy,
        getUserRedactionContext(redactionContexts, project.id),
      ),
    }
  })
}

/** In every project: keeps the dashboard column while the selected project has none. */
export async function countMyBookmarkedSubsubsections(headers: Headers) {
  const session = await endpointAuth.session(headers)
  return db.subsubsection.count({
    where: myBookmarksWhere(Number(session.userId), session.role, undefined),
  })
}

function subsubsectionInProjectWhere(projectSlug: string, subsubsectionId: number) {
  return { id: subsubsectionId, subsection: { project: { slug: projectSlug } } }
}

export async function getSubsubsectionBookmark(
  headers: Headers,
  input: z.infer<typeof GetSubsubsectionBookmarkSchema>,
) {
  const { session } = await endpointAuth.projectRole(headers, input.projectSlug, viewerRoles)

  const bookmark = await db.subsubsectionBookmark.findFirst({
    where: {
      userId: Number(session.userId),
      subsubsection: subsubsectionInProjectWhere(input.projectSlug, input.subsubsectionId),
    },
    select: { id: true },
  })

  return { bookmarked: bookmark !== null }
}

/** Viewers may bookmark. Not logged. */
export async function setSubsubsectionBookmark(
  headers: Headers,
  input: z.infer<typeof SetSubsubsectionBookmarkSchema>,
) {
  const { session } = await endpointAuth.projectRole(headers, input.projectSlug, viewerRoles)
  const userId = Number(session.userId)

  const subsubsection = await db.subsubsection.findFirst({
    where: subsubsectionInProjectWhere(input.projectSlug, input.subsubsectionId),
    select: { id: true },
  })
  if (!subsubsection) throw new NotFoundError()

  if (input.bookmarked) {
    await db.subsubsectionBookmark.createMany({
      data: [{ userId, subsubsectionId: subsubsection.id }],
      skipDuplicates: true,
    })
  } else {
    await db.subsubsectionBookmark.deleteMany({
      where: { userId, subsubsectionId: subsubsection.id },
    })
  }

  return { bookmarked: input.bookmarked }
}
