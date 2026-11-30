import { DocumentTextIcon } from "@heroicons/react/24/outline"
import { format } from "date-fns"
import { de } from "date-fns/locale"
import type { ReactNode } from "react"
import { twJoin } from "tailwind-merge"
import { Markdown } from "@/src/components/core/components/Markdown/Markdown"
import { ProjectRecordAssignmentForm } from "@/src/components/project-records/ProjectRecordAssignmentForm"
import {
  ProjectRecordEmailSourceDisclosure,
  type ProjectRecordEmailSourceValue,
} from "@/src/components/project-records/ProjectRecordEmailSource"
import { ProjectRecordFormTemplatesSection } from "@/src/components/project-records/ProjectRecordFormTemplatesSection"
import { ProjectRecordTagsList } from "@/src/components/project-records/ProjectRecordTagsList"
import {
  ProjectRecordTemplateUploadsList,
  useProjectRecordTemplateUploads,
} from "@/src/components/project-records/ProjectRecordTemplateUploads"
import { ProjectRecordVerknuepfungen } from "@/src/components/project-records/ProjectRecordVerknuepfungen"
import { createProjectRecordFilterUrl } from "@/src/components/project-records/utils/filter/createFilterUrl"
import type { ProjectRecord } from "@/src/server/projectRecords/types"
import { getEffectiveFormTemplates } from "@/src/shared/formTemplates/effectiveFormTemplates"
import { FORM_TEMPLATES_HIDDEN } from "@/src/shared/formTemplates/formTemplatesHidden"

type Props = {
  projectRecord: ProjectRecord & {
    projectRecordEmail?: ProjectRecordEmailSourceValue | null
  }
  /** Rendered under "Dokumente" (between Formulare and Tags on this page). */
  uploadsSection?: ReactNode
}
export const metadataItemClassName = "flex flex-wrap items-center gap-3 text-sm text-gray-600"
export const projectRecordSectionClassName =
  "grid gap-2 sm:grid-cols-[minmax(170px,_190px)_1fr] sm:items-start sm:gap-x-1 sm:gap-y-4"
export const projectRecordSectionLabelClassName = "text-sm font-medium text-gray-700"
export const projectRecordSectionValueClassName = "text-sm text-gray-700"

export const ProjectRecordSummary = ({ projectRecord, uploadsSection }: Props) => {
  const projectSlug = projectRecord.project.slug
  const landAcquisitionModuleEnabled = projectRecord.project.landAcquisitionModuleEnabled
  const templateUploads = useProjectRecordTemplateUploads(
    projectSlug,
    projectRecord.projectRecordTemplate?.id,
  )
  const formTemplates = getEffectiveFormTemplates(projectRecord, {
    projectSlug,
    hasSubsubsection:
      projectRecord.subsubsections.length > 0 || Boolean(projectRecord.subsubsection),
    hasAcquisitionArea:
      projectRecord.acquisitionAreas.length > 0 || Boolean(projectRecord.acquisitionArea),
  })

  const attachedFormTemplates = getEffectiveFormTemplates(projectRecord, {
    projectSlug,
    hasSubsubsection: true,
    hasAcquisitionArea: landAcquisitionModuleEnabled,
  })

  return (
    <div className="my-6 space-y-6">
      <ProjectRecordAssignmentForm key={projectRecord.id} projectRecord={projectRecord}>
        {projectRecord.body && (
          <section className="rounded-md bg-blue-50 p-4">
            <Markdown
              className="prose prose-sm max-w-none text-gray-700 prose-p:my-2 prose-p:text-sm prose-ol:my-2 prose-ol:pl-4 prose-ol:leading-tight prose-ul:my-2 prose-ul:list-disc prose-ul:pl-4 prose-ul:leading-tight"
              markdown={projectRecord.body}
            />
          </section>
        )}

        {projectRecord.projectRecordEmail && (
          <ProjectRecordEmailSourceDisclosure
            email={projectRecord.projectRecordEmail}
            className="mb-6"
          />
        )}

        <div className={projectRecordSectionClassName}>
          <p className={projectRecordSectionLabelClassName}>Am/bis:</p>
          <p className={projectRecordSectionValueClassName}>
            {projectRecord.date ? format(new Date(projectRecord.date), "P", { locale: de }) : "—"}
          </p>
        </div>

        {/* One row for both relation types, rendered by the same component the list uses. */}
        <div className={projectRecordSectionClassName}>
          <p className={projectRecordSectionLabelClassName}>Verknüpfungen:</p>
          <ProjectRecordVerknuepfungen
            projectSlug={projectSlug}
            landAcquisitionModuleEnabled={projectRecord.project.landAcquisitionModuleEnabled}
            withSubsection={projectRecord.project.showSubsectionInRecordLinks}
            subsubsection={projectRecord.subsubsection}
            subsubsections={projectRecord.subsubsections}
            acquisitionArea={projectRecord.acquisitionArea}
            acquisitionAreas={projectRecord.acquisitionAreas}
            className={twJoin(projectRecordSectionValueClassName, "[&>ul]:mt-0")}
          />
        </div>

        {templateUploads.length > 0 && (
          <div className={projectRecordSectionClassName}>
            <p className={projectRecordSectionLabelClassName}>Dokumente zum Herunterladen:</p>
            <div className={projectRecordSectionValueClassName}>
              <ProjectRecordTemplateUploadsList
                projectSlug={projectSlug}
                uploads={templateUploads}
              />
            </div>
          </div>
        )}

        {!FORM_TEMPLATES_HIDDEN && attachedFormTemplates.length > 0 && (
          <div className={projectRecordSectionClassName}>
            <p className={projectRecordSectionLabelClassName}>Formulare:</p>
            {formTemplates.length === 0 ? (
              <div className="flex flex-col gap-1 text-sm">
                {attachedFormTemplates.map((formTemplate) => (
                  <p key={formTemplate.id} className="flex items-center gap-1 text-gray-500">
                    <DocumentTextIcon className="size-4 shrink-0" aria-hidden />
                    {formTemplate.title}
                  </p>
                ))}
                <p className="text-sm text-gray-500">
                  Zum Ausfüllen muss der Eintrag mit einer Maßnahme
                  {landAcquisitionModuleEnabled ? " oder Verhandlungsfläche" : ""} verknüpft sein.
                </p>
              </div>
            ) : (
              <ProjectRecordFormTemplatesSection
                projectSlug={projectSlug}
                projectRecord={projectRecord}
                formTemplates={formTemplates}
              />
            )}
          </div>
        )}

        <div>
          <p className={twJoin(projectRecordSectionLabelClassName, "mb-2")}>Dokumente:</p>
          {uploadsSection}
        </div>

        <div className={projectRecordSectionClassName}>
          <p className={projectRecordSectionLabelClassName}>Tags:</p>
          {projectRecord.tags.length ? (
            <div className={projectRecordSectionValueClassName}>
              <ProjectRecordTagsList
                tags={projectRecord.tags}
                getTagHref={(tag) => createProjectRecordFilterUrl(projectSlug, { tag })}
              />
            </div>
          ) : (
            <span className="text-sm text-gray-500">Keine Tags zugeordnet</span>
          )}
        </div>
      </ProjectRecordAssignmentForm>
    </div>
  )
}
