import { McpModeEnum, Project, StateKeyEnum } from "@/src/prisma/generated/client"

export const mockProject: Project = {
  id: 1,
  slug: "rs23",
  subTitle: "Radschnellverbindung Berliner Wasserwege",
  partOf: null,
  description: `*Lorem ipsum dolor sit amet*, consetetur sadipscing elitr.

Sed diam nonumy eirmod tempor invidunt ut labore et dolore magna aliquyam erat, sed diam voluptua. At vero eos et accusam et justo duo dolores et ea rebum. Stet clita kasd gubergren, no sea takimata sanctus est Lorem ipsum dolor sit amet. Lorem ipsum dolor sit amet, consetetur sadipscing elitr.`,
  logoSrc: "rsv8-logo.png",
  partnerLogoSrcs: ["rsv8-logo.png", "test.png"],
  createdAt: new Date(),
  updatedAt: new Date(),
  exportEnabled: false,
  aiEnabled: false,
  assignmentRepliesEnabled: false,
  landAcquisitionModuleEnabled: false,
  showLogEntries: false,
  bookmarksEnabled: false,
  showSubsectionInRecordLinks: false,
  evaluationsEnabled: false,
  externalShareEnabled: false,
  externalShareToken: null,
  mcpMode: McpModeEnum.DISABLED,
  mcpDirectUntil: null,
  alkisStateKey: StateKeyEnum.DISABLED,
  projectLeadId: null,
  subsubsectionExtraFieldDefinitions: [],
}
