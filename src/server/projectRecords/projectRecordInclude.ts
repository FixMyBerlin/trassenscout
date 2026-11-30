/** Who created or last edited a Maßnahme is stored, but not sent with a Protokoll. */
export const subsubsectionAuditUserIds = { createdById: true, updatedById: true } as const

/**
 * Shared include configuration for project record queries.
 * This ensures consistent data structure across all project record queries.
 */
export const projectRecordInclude = {
  project: {
    select: {
      slug: true,
      aiEnabled: true,
      landAcquisitionModuleEnabled: true,
      showSubsectionInRecordLinks: true,
      projectLeadId: true,
    },
  },
  tags: true,
  subsubsection: {
    omit: subsubsectionAuditUserIds,
    include: {
      subsection: {
        select: { slug: true },
      },
    },
  },
  subsubsections: {
    omit: subsubsectionAuditUserIds,
    include: {
      subsection: {
        select: { slug: true },
      },
    },
  },
  acquisitionArea: {
    select: {
      id: true,
      subsubsection: {
        select: {
          slug: true,
          subsection: { select: { slug: true } },
        },
      },
      parcel: {
        select: {
          alkisParcelId: true,
        },
      },
    },
  },
  acquisitionAreas: {
    select: {
      id: true,
      subsubsection: {
        select: {
          slug: true,
          subsection: { select: { slug: true } },
        },
      },
      parcel: {
        select: {
          alkisParcelId: true,
        },
      },
    },
  },
  formTemplates: {
    select: {
      id: true,
      title: true,
      slug: true,
      type: true,
      projects: { select: { slug: true } },
    },
    orderBy: { title: "asc" },
  },
  projectRecordTemplate: { select: { id: true, templateTitle: true } },
  uploads: {
    orderBy: { id: "desc" },
    select: {
      id: true,
      title: true,
      externalUrl: true,
    },
  },
  author: {
    select: {
      id: true,
      firstName: true,
      institution: true,
      lastName: true,
    },
  },
  updatedBy: {
    select: {
      id: true,
      firstName: true,
      institution: true,
      lastName: true,
    },
  },
  reviewedBy: {
    select: {
      id: true,
      firstName: true,
      institution: true,
      lastName: true,
    },
  },
  assignedTo: {
    select: {
      id: true,
      firstName: true,
      institution: true,
      lastName: true,
    },
  },
  projectRecordComments: {
    select: {
      id: true,
      projectRecordId: true,
      userId: true,
      createdAt: true,
      updatedAt: true,
      body: true,
      author: {
        select: {
          id: true,
          role: true,
          firstName: true,
          institution: true,
          lastName: true,
        },
      },
    },
    orderBy: { id: "asc" },
  },
  projectRecordEmail: {
    select: {
      id: true,
      textBody: true,
      from: true,
      date: true,
      subject: true,
      uploads: { select: { id: true, title: true } },
    },
  },
} as const
