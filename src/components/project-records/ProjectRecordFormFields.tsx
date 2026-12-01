import { useQuery } from "@tanstack/react-query"
import { SuperAdminLogData } from "@/src/components/core/components/AdminBox/SuperAdminLogData"
import { FieldLayout } from "@/src/components/core/components/forms/FieldLayout"
import { useCoreAppFormContext } from "@/src/components/core/components/forms/hooks/formContext"
import { useFormValue } from "@/src/components/core/components/forms/hooks/useFormValue"
import { getFullnameWithInstitution } from "@/src/components/core/users/getFullname"
import { NumberArraySchema } from "@/src/components/core/utils/schema-shared"
import { useAssignedToItems } from "@/src/components/project-records/hooks/useAssignedToItems"
import { useSessionUploadCleanup } from "@/src/components/project-records/hooks/useSessionUploadCleanup"
import { ProjectRecordAssignmentFields } from "@/src/components/project-records/ProjectRecordAssignmentFields"
import {
  ProjectRecordEmailSource,
  ProjectRecordEmailSourceDisclosure,
  type ProjectRecordEmailSourceValue,
} from "@/src/components/project-records/ProjectRecordEmailSource"
import { ProjectRecordFormTemplatesField } from "@/src/components/project-records/ProjectRecordFormTemplatesField"
import { ProjectRecordFormTemplatesPreview } from "@/src/components/project-records/ProjectRecordFormTemplatesPreview"
import {
  ProjectRecordTemplateUploadsList,
  useProjectRecordTemplateUploads,
} from "@/src/components/project-records/ProjectRecordTemplateUploads"
import {
  formatAcquisitionAreaRelationOptionLabel,
  formatSubsubsectionRelationOptionLabel,
  useShowSubsection,
} from "@/src/components/project-records/ProjectRelationLinks"
import { TagsFormSection } from "@/src/components/tags/TagsFormSection"
import { ProjectUploadDropzone } from "@/src/components/uploads/ProjectUploadDropzone"
import { UploadTable } from "@/src/components/uploads/UploadTable"
import type { ProjectRecordEditingState } from "@/src/prisma/generated/browser"
import { acquisitionAreasQueryOptions } from "@/src/server/acquisitionAreas/acquisitionAreasQueryOptions"
import { projectUsersQueryOptions } from "@/src/server/memberships/projectUsersQueryOptions"
import { subsubsectionsQueryOptions } from "@/src/server/subsubsections/subsubsectionsQueryOptions"
import { uploadsQueryOptions } from "@/src/server/uploads/uploadsQueryOptions"
import { currentUserQueryOptions } from "@/src/server/users/usersQueryOptions"
import { FORM_TEMPLATES_HIDDEN } from "@/src/shared/formTemplates/formTemplatesHidden"

type Props = {
  formMode?: "create" | "edit"
  relationContext?: "project" | "subsubsection" | "acquisitionArea"
  splitView?: boolean
  projectSlug: string
  landAcquisitionModuleEnabled?: boolean
  disableSuspenseQueries?: boolean
  emailSource?: ProjectRecordEmailSourceValue | null
  authorLabel?: string | null
}

export const ProjectRecordFormFields = ({
  formMode = "edit",
  relationContext = "project",
  projectSlug,
  emailSource,
  authorLabel,
  splitView,
  landAcquisitionModuleEnabled = false,
  disableSuspenseQueries: _disableSuspenseQueries = false,
}: Props) => {
  const form = useCoreAppFormContext()
  const queryBehavior = {
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  } as const

  const { data: subsubsections = [] } = useQuery({
    ...subsubsectionsQueryOptions({ projectSlug }),
    ...queryBehavior,
  })
  const { data: acquisitionAreas = [] } = useQuery({
    ...acquisitionAreasQueryOptions({ projectSlug }),
    enabled: landAcquisitionModuleEnabled,
    ...queryBehavior,
  })
  const { data: users = [] } = useQuery({
    ...projectUsersQueryOptions({ projectSlug }),
    ...queryBehavior,
  })
  const { data: currentUser } = useQuery({ ...currentUserQueryOptions(), ...queryBehavior })
  const { trackSessionUploads } = useSessionUploadCleanup({ projectSlug })
  const uploadsValue = useFormValue("uploads")
  const projectRecordTemplateId = Number(useFormValue("projectRecordTemplateId")) || null
  const templateUploads = useProjectRecordTemplateUploads(projectSlug, projectRecordTemplateId)

  const uploadIds = NumberArraySchema.parse(uploadsValue)

  const { data: allUploads = [] } = useQuery({
    ...uploadsQueryOptions({ projectSlug }),
    enabled: uploadIds.length > 0,
    ...queryBehavior,
  })
  const selectedUploads = allUploads.filter((upload) => uploadIds.includes(upload.id))
  const removeUpload = (uploadId: number) =>
    form.setFieldValue(
      "uploads",
      uploadIds.filter((id) => id !== uploadId),
    )

  const subsubsectionId = useFormValue<number | null>("subsubsectionId")
  const subsubsectionsValue = useFormValue("subsubsections")
  const acquisitionAreaId = useFormValue<number | null>("acquisitionAreaId")
  const acquisitionAreasValue = useFormValue("acquisitionAreas")
  const editingState = useFormValue<ProjectRecordEditingState>("editingState")
  const assignedToItems = useAssignedToItems({
    projectSlug,
    users,
    subsubsectionIds: [subsubsectionId, ...NumberArraySchema.parse(subsubsectionsValue)],
    acquisitionAreaIds: [acquisitionAreaId, ...NumberArraySchema.parse(acquisitionAreasValue)],
  })

  const withSubsection = useShowSubsection(projectSlug)
  const subsubsectionItems = subsubsections
    .sort((a, b) => a.subsection.slug.localeCompare(b.subsection.slug))
    .map((subsubsection) => ({
      value: String(subsubsection.id),
      label: formatSubsubsectionRelationOptionLabel(subsubsection, { withSubsection }),
    }))

  const acquisitionAreaItems = acquisitionAreas.map((acquisitionArea) => ({
    value: String(acquisitionArea.id),
    label: formatAcquisitionAreaRelationOptionLabel(acquisitionArea),
  }))

  const showSubsubsectionField = !(formMode === "create" && relationContext === "acquisitionArea")
  const showAcquisitionAreaField =
    landAcquisitionModuleEnabled && !(formMode === "create" && relationContext === "subsubsection")
  const isCreateMode = formMode === "create"

  const dateLabel = isCreateMode ? "am/bis *" : "am/bis"
  const titleLabel = isCreateMode ? "Titel *" : "Titel"
  const assignmentAndStatusFields = (
    <ProjectRecordAssignmentFields
      assignedToItems={assignedToItems}
      editingState={editingState}
      fromLabel={
        isCreateMode ? (getFullnameWithInstitution(currentUser) ?? currentUser?.email) : authorLabel
      }
    />
  )

  return (
    <>
      <div className={splitView ? "flex gap-6" : ""}>
        <div className={splitView ? "flex-1 space-y-6" : "space-y-6"}>
          {assignmentAndStatusFields}

          {emailSource && !splitView && (
            <ProjectRecordEmailSourceDisclosure email={emailSource} withHelp={false} />
          )}

          <form.AppField name="title">
            {(field) => <field.TextField label={titleLabel} />}
          </form.AppField>
          <form.AppField name="body">
            {(field) => <field.TextareaField label="Nachricht" rows={20} />}
          </form.AppField>
          <form.AppField name="date">
            {(field) => <field.TextField type="date" label={dateLabel} placeholder="" />}
          </form.AppField>

          {(showSubsubsectionField || showAcquisitionAreaField) && (
            <FieldLayout label="Verknüpfungen">
              <div className="flex flex-col gap-3">
                {showSubsubsectionField && (
                  <form.AppField name="subsubsections">
                    {(field) => (
                      <field.Combobox items={subsubsectionItems} placeholder="Maßnahme suchen" />
                    )}
                  </form.AppField>
                )}
                {showAcquisitionAreaField && (
                  <form.AppField name="acquisitionAreas">
                    {(field) => (
                      <field.Combobox
                        items={acquisitionAreaItems}
                        placeholder="Verhandlungsfläche suchen"
                      />
                    )}
                  </form.AppField>
                )}
              </div>
            </FieldLayout>
          )}
        </div>

        {emailSource && splitView && <ProjectRecordEmailSource email={emailSource} />}
      </div>

      {!FORM_TEMPLATES_HIDDEN && isCreateMode && (
        <ProjectRecordFormTemplatesPreview
          projectSlug={projectSlug}
          landAcquisitionModuleEnabled={landAcquisitionModuleEnabled}
        />
      )}
      {!FORM_TEMPLATES_HIDDEN && <ProjectRecordFormTemplatesField projectSlug={projectSlug} />}
      {templateUploads.length > 0 && (
        <FieldLayout label="Dokumente zum Herunterladen">
          <ProjectRecordTemplateUploadsList projectSlug={projectSlug} uploads={templateUploads} />
        </FieldLayout>
      )}

      <FieldLayout label="Dokumente">
        <div className="flex flex-col gap-2">
          <UploadTable
            projectSlug={projectSlug}
            withAction={false}
            withDelete
            withRelations={false}
            uploads={selectedUploads}
            onDelete={async (uploadId) => removeUpload(uploadId)}
            onRemove={removeUpload}
          />
          <ProjectUploadDropzone
            projectSlug={projectSlug}
            forNewProjectRecord={formMode === "create"}
            onUploadComplete={async (newUploadIds: number[]) => {
              trackSessionUploads(newUploadIds)
              const existingUploads = NumberArraySchema.parse(uploadsValue)
              const newUploads = [...new Set([...existingUploads, ...newUploadIds])]
              form.setFieldValue("uploads", newUploads)
            }}
          />
        </div>
      </FieldLayout>

      <TagsFormSection projectSlug={projectSlug} showManageLink />

      <SuperAdminLogData data={{ uploadsValue, uploadIds }} />
    </>
  )
}
