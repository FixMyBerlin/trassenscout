import { z } from "zod"
import { frenchQuote } from "@/src/components/core/components/text/quote"
import { shortTitle } from "@/src/components/core/components/text/titles"
import { MembershipRoleEnum, UserRoleEnum } from "@/src/prisma/generated/browser"
import { endpointAuth } from "@/src/server/auth/endpointAuth.server"
import { authorizeProjectMemberByProjectSlug } from "@/src/server/authorization/authorizeProjectMember.server"
import { editorRoles } from "@/src/server/authorization/constants"
import db from "@/src/server/db.server"
import { setExternalShareEnabled } from "@/src/server/externalShare/_utils/externalShareToken.server"
import { createLogEntry } from "@/src/server/logEntries/create/createLogEntry"
import { effectiveMcpMode, mcpDirectUntilFromNow } from "@/src/server/mcp/effectiveMcpMode"
import { membershipUpdateSession } from "@/src/server/memberships/membershipUpdateSession"
import { UpdateProjectSchema } from "@/src/shared/projects/schemas"
import {
  CreateProjectSchema,
  GetProjectBySlugSchema,
  UpdateProjectMcpModeSchema,
  UpdateProjectsFeatureFlagSchema,
} from "./projects.inputSchemas"
import { getEditableProjectsForInvite } from "./queries/getEditableProjectsForInvite.server"

const projectSelect = {
  id: true,
  aiEnabled: true,
  alkisStateKey: true,
  description: true,
  evaluationsEnabled: true,
  exportEnabled: true,
  externalShareEnabled: true,
  landAcquisitionModuleEnabled: true,
  logoSrc: true,
  partnerLogoSrcs: true,
  partOf: true,
  projectLeadId: true,
  showLogEntries: true,
  showSubsectionInRecordLinks: true,
  bookmarksEnabled: true,
  slug: true,
  subTitle: true,
  subsubsectionExtraFieldDefinitions: true,
  operators: {
    select: {
      id: true,
      slug: true,
    },
    orderBy: { order: "asc" },
  },
} as const

export async function getProjectsForCurrentUser(headers: Headers) {
  const session = await endpointAuth.session(headers)
  const userId = Number(session.userId)
  // The caller's own membership, so the client can apply role-based rules per project.
  const select = {
    ...projectSelect,
    memberships: { where: { userId }, select: { role: true } },
  } as const

  if (session.role === UserRoleEnum.ADMIN) {
    return db.project.findMany({ orderBy: { slug: "asc" }, select })
  }

  return db.project.findMany({
    orderBy: { slug: "asc" },
    select,
    where: { memberships: { some: { userId } } },
  })
}

export async function getProjectsForInvite(headers: Headers) {
  const session = await endpointAuth.session(headers)
  return getEditableProjectsForInvite(session)
}

export async function getProjectBySlug(
  headers: Headers,
  input: z.infer<typeof GetProjectBySlugSchema>,
) {
  const session = await endpointAuth.session(headers)

  return db.project.findFirstOrThrow({
    select: projectSelect,
    where: {
      slug: input.projectSlug,
      ...(session.role === UserRoleEnum.ADMIN
        ? {}
        : { memberships: { some: { userId: Number(session.userId) } } }),
    },
  })
}

const updateProjectSelect = {
  id: true,
  slug: true,
  subTitle: true,
  partOf: true,
  description: true,
  logoSrc: true,
  partnerLogoSrcs: true,
  exportEnabled: true,
  aiEnabled: true,
  alkisStateKey: true,
  landAcquisitionModuleEnabled: true,
  projectLeadId: true,
} as const

export async function updateProject(headers: Headers, input: z.infer<typeof UpdateProjectSchema>) {
  const session = await endpointAuth.session(headers)
  await authorizeProjectMemberByProjectSlug(session, input.projectSlug, editorRoles)

  const { projectSlug, partnerLogoSrcs, partOf, alkisStateKey, projectLeadId, ...data } = input
  const previous = await db.project.findFirstOrThrow({
    where: { slug: projectSlug },
    select: updateProjectSelect,
  })
  const isAdmin = session.role === UserRoleEnum.ADMIN

  // Only an editor of the project can be its Projektleitung.
  if (isAdmin && projectLeadId != null && projectLeadId !== previous.projectLeadId) {
    const projectLeadMembership = await db.membership.findFirst({
      where: { projectId: previous.id, userId: projectLeadId, role: MembershipRoleEnum.EDITOR },
      select: { id: true },
    })
    if (!projectLeadMembership) {
      throw new Error("Die Projektleitung braucht Bearbeitungsrechte in diesem Projekt.")
    }
  }

  // Explicit select: editors get this row back, and it must not carry the share token.
  const project = await db.project.update({
    where: { slug: projectSlug },
    data: {
      ...data,
      partnerLogoSrcs: partnerLogoSrcs || undefined,
      // Admin-only fields (SuperAdminBox); editors keep the stored values.
      ...(isAdmin ? { partOf, alkisStateKey, projectLeadId } : {}),
    },
    select: updateProjectSelect,
  })

  await createLogEntry({
    action: "UPDATE",
    message: `Projekt ${frenchQuote(shortTitle(project.slug))} wurde bearbeitet.`,
    userId: Number(session.userId),
    projectId: project.id,
    previousRecord: {
      id: previous.id,
      slug: previous.slug,
      subTitle: previous.subTitle,
      partOf: previous.partOf,
      description: previous.description,
      logoSrc: previous.logoSrc,
      partnerLogoSrcs: previous.partnerLogoSrcs,
      exportEnabled: previous.exportEnabled,
      aiEnabled: previous.aiEnabled,
      alkisStateKey: previous.alkisStateKey,
      landAcquisitionModuleEnabled: previous.landAcquisitionModuleEnabled,
      projectLeadId: previous.projectLeadId,
    },
    updatedRecord: {
      id: project.id,
      slug: project.slug,
      subTitle: project.subTitle,
      partOf: project.partOf,
      description: project.description,
      logoSrc: project.logoSrc,
      partnerLogoSrcs: project.partnerLogoSrcs,
      exportEnabled: project.exportEnabled,
      aiEnabled: project.aiEnabled,
      alkisStateKey: project.alkisStateKey,
      landAcquisitionModuleEnabled: project.landAcquisitionModuleEnabled,
      projectLeadId: project.projectLeadId,
    },
  })

  if (previous?.slug && previous.slug !== project.slug) {
    await membershipUpdateSession(Number(session.userId))
  }

  return project
}

export async function getProjectsAdmin(headers: Headers) {
  await endpointAuth.admin(headers)

  const projects = await db.project.findMany({
    orderBy: { slug: "asc" },
    take: 100,
  })

  return { projects }
}

export async function getAdminProjectsWithCounts(headers: Headers) {
  await endpointAuth.admin(headers)

  const projects = await db.project.findMany({
    orderBy: { id: "asc" },
    take: 100,
  })

  const projectsWithCounts = await Promise.all(
    projects
      .sort((a, b) => a.slug.localeCompare(b.slug))
      .map(async (project) => {
        const [subsectionCount, subsubsectionCount] = await Promise.all([
          db.subsection.count({ where: { projectId: project.id } }),
          db.subsubsection.count({
            where: { subsection: { projectId: project.id } },
          }),
        ])

        return {
          ...project,
          subsectionCount,
          subsubsectionCount,
        }
      }),
  )

  return { projects: projectsWithCounts }
}

export async function createProject(headers: Headers, input: z.infer<typeof CreateProjectSchema>) {
  const adminSession = await endpointAuth.admin(headers)
  const { partnerLogoSrcs, ...data } = input

  const project = await db.project.create({
    data: { ...data, partnerLogoSrcs: partnerLogoSrcs || undefined },
  })

  await createLogEntry({
    action: "CREATE",
    message: `Neues Projekt ${frenchQuote(shortTitle(project.slug))} wurde erstellt.`,
    userId: Number(adminSession.userId),
    projectId: project.id,
    updatedRecord: {
      id: project.id,
      slug: project.slug,
      subTitle: project.subTitle,
      partOf: project.partOf,
      description: project.description,
      logoSrc: project.logoSrc,
      partnerLogoSrcs: project.partnerLogoSrcs,
      exportEnabled: project.exportEnabled,
      aiEnabled: project.aiEnabled,
      alkisStateKey: project.alkisStateKey,
      landAcquisitionModuleEnabled: project.landAcquisitionModuleEnabled,
    },
  })

  return project
}

export async function updateProjectsFeatureFlag(
  headers: Headers,
  input: z.infer<typeof UpdateProjectsFeatureFlagSchema>,
) {
  const adminSession = await endpointAuth.admin(headers)
  const { projectSlugs, key, enabled } = input

  if (key === "externalShareEnabled") {
    return setExternalShareEnabled({ projectSlugs, enabled, userId: Number(adminSession.userId) })
  }

  return db.project.updateMany({
    where: { slug: { in: projectSlugs } },
    data: { [key]: enabled },
  })
}

export async function updateProjectMcpMode(
  headers: Headers,
  input: z.infer<typeof UpdateProjectMcpModeSchema>,
) {
  await endpointAuth.admin(headers)
  const now = new Date()
  const mcpDirectUntil = input.mcpMode === "DIRECT" ? mcpDirectUntilFromNow(now) : null
  const project = await db.project.update({
    where: { slug: input.projectSlug },
    data: { mcpMode: input.mcpMode, mcpDirectUntil },
    select: { slug: true, mcpMode: true, mcpDirectUntil: true },
  })

  return {
    slug: project.slug,
    mcpMode: project.mcpMode,
    mcpDirectUntil: project.mcpDirectUntil?.toISOString() ?? null,
    effectiveMcpMode: effectiveMcpMode(
      { mcpMode: project.mcpMode, mcpDirectUntil: project.mcpDirectUntil },
      now,
    ),
  }
}
