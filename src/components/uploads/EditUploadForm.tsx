import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import { z } from "zod"
import { SuperAdminLogData } from "@/src/components/core/components/AdminBox/SuperAdminLogData"
import { BackLink } from "@/src/components/core/components/forms/BackLink"
import { FormDirtyStateReporter } from "@/src/components/core/components/forms/FormDirtyStateReporter"
import { FormShell } from "@/src/components/core/components/forms/FormShell"
import { useCoreAppFormContext } from "@/src/components/core/components/forms/hooks/formContext"
import { useAppForm } from "@/src/components/core/components/forms/hooks/useAppForm"
import {
  applyFormSubmitResult,
  FORM_ERROR,
} from "@/src/components/core/components/forms/utils/formSubmitResult"
import { formatFileSize } from "@/src/components/core/utils/formatFileSize"
import {
  formatAcquisitionAreaRelationOptionLabel,
  formatSubsubsectionRelationOptionLabel,
  useShowSubsection,
} from "@/src/components/project-records/ProjectRelationLinks"
import { getM2MInitialValues } from "@/src/components/project-records/utils/getM2MInitialValues"
import { TagsFormSection } from "@/src/components/tags/TagsFormSection"
import { acquisitionAreasQueryOptions } from "@/src/server/acquisitionAreas/acquisitionAreasQueryOptions"
import type { AcquisitionAreasList } from "@/src/server/acquisitionAreas/types"
import { projectRecordQueryOptions } from "@/src/server/projectRecords/projectRecordsQueryOptions"
import { subsubsectionsQueryOptions } from "@/src/server/subsubsections/subsubsectionsQueryOptions"
import type { SubsubsectionsList } from "@/src/server/subsubsections/types"
import { uploadQueryOptions } from "@/src/server/uploads/uploadQueryOptions"
import { updateUploadFn } from "@/src/server/uploads/uploads.functions"
import { resolvedToNavigateOptions } from "@/src/shared/routing/resolvedTo"
import { canExternallyShareUpload } from "@/src/shared/uploads/externalShare"
import {
  uploadFormDefaultValues,
  UploadFormSchema,
  UploadSchema,
} from "@/src/shared/uploads/schemas"
import { getFilenameFromS3 } from "@/src/shared/uploads/url"
import { DeleteUploadActionBar } from "./DeleteUploadActionBar"
import { LuckyCloudActionBar } from "./LuckyCloudActionBar"
import { LuckyCloudDocumentLink } from "./LuckyCloudDocumentLink"
import { LuckyCloudNotice } from "./LuckyCloudNotice"
import { UploadLocationMap } from "./map/UploadLocationMap"
import { SummaryField } from "./SummaryField"
import { SuperAdminLuckyCloud } from "./SuperAdminLuckyCloud"
import { UploadAuthorAndDates } from "./UploadAuthorAndDates"
import { UploadPreview } from "./UploadPreview"
import { UploadProjectRecordLinks } from "./UploadProjectRecordLinks"
import { invalidateUploadLists } from "./uploadQueryCache"
import type { UploadWithRelations } from "./uploadTypes"

type UploadSubsectionFieldsProps = {
  projectSlug: string
  landAcquisitionModuleEnabled: boolean
  subsubsections: SubsubsectionsList
  acquisitionAreas: AcquisitionAreasList
}

const UploadSubsectionFields = ({
  projectSlug,
  acquisitionAreas,
  landAcquisitionModuleEnabled,
  subsubsections,
}: UploadSubsectionFieldsProps) => {
  const form = useCoreAppFormContext()
  const withSubsection = useShowSubsection(projectSlug)

  const subsubsectionCheckboxItems = [...subsubsections]
    .sort((a, b) => {
      const subsectionCompare = a.subsection.slug.localeCompare(b.subsection.slug)
      if (subsectionCompare !== 0) return subsectionCompare
      return a.slug.localeCompare(b.slug)
    })
    .map((ss) => ({
      value: String(ss.id),
      label: formatSubsubsectionRelationOptionLabel(ss, { withSubsection }),
    }))

  const acquisitionAreaCheckboxItems = [...acquisitionAreas]
    .sort((a, b) => {
      const subsectionCompare = a.subsubsection.subsection.slug.localeCompare(
        b.subsubsection.subsection.slug,
      )
      if (subsectionCompare !== 0) return subsectionCompare
      const subsubCompare = a.subsubsection.slug.localeCompare(b.subsubsection.slug)
      if (subsubCompare !== 0) return subsubCompare
      return a.id - b.id
    })
    .map((acquisitionArea) => ({
      value: String(acquisitionArea.id),
      label: formatAcquisitionAreaRelationOptionLabel(acquisitionArea),
    }))

  return (
    <div className="flex flex-col gap-4">
      <form.AppField name="subsubsections">
        {(field) => (
          <field.Combobox
            label="Verknüpfung mit Maßnahmen"
            placeholder="Maßnahme suchen"
            items={subsubsectionCheckboxItems}
          />
        )}
      </form.AppField>
      {landAcquisitionModuleEnabled && (
        <form.AppField name="acquisitionAreas">
          {(field) => (
            <field.Combobox
              label="Verknüpfungen mit Verhandlungsflächen"
              placeholder="Verhandlungsfläche suchen"
              items={acquisitionAreaCheckboxItems}
            />
          )}
        </form.AppField>
      )}
    </div>
  )
}

type Props = {
  upload: UploadWithRelations
  projectSlug: string
  returnPath: string
  returnText: string
  hideBackLink?: boolean
  onSuccess?: () => void | Promise<void>
  onDeleted?: () => void | Promise<void>
  onDirtyChange?: (isDirty: boolean) => void
  onSubmittingChange?: (isSubmitting: boolean) => void
}

const createUploadFormValues = (upload: UploadWithRelations) => ({
  title: upload.title,
  externalUrl: upload.externalUrl,
  summary: upload.summary,
  subsubsections: upload.subsubsections?.map((s) => String(s.id)) ?? [],
  acquisitionAreas: upload.acquisitionAreas?.map((a) => String(a.id)) ?? [],
  tags: getM2MInitialValues(upload.tags),
  projectRecordEmailId: upload.projectRecordEmailId,
  mimeType: upload.mimeType,
  latitude: upload.latitude,
  longitude: upload.longitude,
  collaborationUrl: upload.collaborationUrl,
  collaborationPath: upload.collaborationPath,
  externalShareEnabled: upload.externalShareEnabled,
  surveyResponseId: upload.surveyResponseId,
  projectRecords: upload.projectRecords?.map((projectRecord) => projectRecord.id) ?? [],
})

const getUploadFormKey = (upload: UploadWithRelations) => {
  const lastUpdatedAt = upload.updatedAt ?? upload.createdAt
  return `${upload.id}-${lastUpdatedAt.toISOString()}`
}

export const EditUploadForm = ({
  upload,
  projectSlug,
  returnPath,
  returnText,
  hideBackLink = false,
  onSuccess,
  onDeleted,
  onDirtyChange,
  onSubmittingChange,
}: Props) => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [isGeneratingSummary, setIsGeneratingSummary] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const { data: subsubsectionsData } = useSuspenseQuery(subsubsectionsQueryOptions({ projectSlug }))
  const { data: acquisitionAreasData } = useSuspenseQuery(
    acquisitionAreasQueryOptions({ projectSlug }),
  )
  const updateUploadMutation = useMutation({ mutationFn: updateUploadFn })

  const initialValues = createUploadFormValues(upload)
  const formKey = getUploadFormKey(upload)
  const linkedProjectRecords = upload.projectRecords ?? []

  const form = useAppForm({
    defaultValues: { ...uploadFormDefaultValues, ...initialValues },
    validators: { onSubmit: UploadFormSchema } as never,
    onSubmit: async ({ value }) => {
      onSubmittingChange?.(true)
      try {
        await updateUploadMutation.mutateAsync({
          data: {
            ...(value as unknown as z.infer<typeof UploadSchema>),
            id: upload.id,
            projectSlug,
            tags: (value.tags as string[] | boolean) === true ? false : value.tags,
          },
        })

        const nextProjectRecordIds = Array.isArray(value.projectRecords) ? value.projectRecords : []
        const projectRecordIdsToRefresh = new Set<number>([
          ...(upload.projectRecords?.map((projectRecord) => projectRecord.id) ?? []),
          ...nextProjectRecordIds,
        ])

        // Not awaited, so long lists don't hold up the save.
        void invalidateUploadLists(queryClient, projectSlug)
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: uploadQueryOptions({ projectSlug, id: upload.id }).queryKey,
          }),
          ...Array.from(projectRecordIdsToRefresh).map((projectRecordId) =>
            queryClient.invalidateQueries({
              queryKey: projectRecordQueryOptions({
                projectSlug,
                id: projectRecordId,
              }).queryKey,
            }),
          ),
        ])

        if (onSuccess) {
          await onSuccess()
        } else {
          void navigate({ ...resolvedToNavigateOptions(returnPath) })
        }
      } catch (error: unknown) {
        onSubmittingChange?.(false)
        console.error(error)
        applyFormSubmitResult(
          form,
          { [FORM_ERROR]: error instanceof Error ? error.message : String(error) },
          setFormError,
        )
      }
    },
  })

  return (
    <>
      <div className="flex flex-col gap-6 sm:gap-10">
        <FormShell
          key={formKey}
          form={form}
          formError={formError}
          className="grow"
          submitText="Speichern"
          submitDisabled={isGeneratingSummary}
          actionBarRight={
            <>
              <LuckyCloudActionBar upload={upload} projectSlug={projectSlug} />
              <DeleteUploadActionBar
                projectSlug={projectSlug}
                uploadId={upload.id}
                uploadTitle={upload.title}
                uploadLinks={upload}
                upload={upload}
                returnPath={returnPath}
                onDeleted={onDeleted}
              />
            </>
          }
          backLink={hideBackLink ? null : <BackLink to={returnPath} text={returnText} />}
        >
          <FormDirtyStateReporter onDirtyChange={onDirtyChange} />
          <div className="flex justify-center sm:block">
            <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
              <div className="shrink-0">
                <UploadPreview
                  uploadId={upload.id}
                  projectSlug={projectSlug}
                  size="detail"
                  showTitle={false}
                />
              </div>
              <div className="grow space-y-5">
                <div className="flex items-center justify-between">
                  <div>
                    <label htmlFor="filename" className="block text-sm font-medium text-gray-700">
                      Dateiname {upload.fileSize && "(Größe)"}
                    </label>{" "}
                    <p className="text-sm text-gray-500">
                      {getFilenameFromS3(upload.externalUrl)}
                      {upload.fileSize && ` (${formatFileSize(upload.fileSize)})`}
                    </p>
                  </div>
                  <LuckyCloudDocumentLink collaborationUrl={upload.collaborationUrl} />
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <label htmlFor="title" className="block text-sm font-medium text-gray-700">
                      Anzeigename
                    </label>
                    <p className="text-sm text-gray-500">
                      Wenn der ursprüngliche Dateiname kryptisch oder zu lang ist, können Sie hier
                      eine verständliche Bezeichnung eingeben. Dieser Name wird dann anstelle des
                      Dateinamens in der Listenansicht und der Vorschau angezeigt.
                    </p>
                  </div>
                  <form.AppField name="title">
                    {(field) => (
                      <field.TextField
                        type="text"
                        label=""
                        labelProps={{ className: "sr-only mb-0" }}
                        placeholder="Anzeigenamen eingeben"
                      />
                    )}
                  </form.AppField>
                </div>
              </div>
            </div>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <UploadProjectRecordLinks
              projectSlug={projectSlug}
              projectRecords={linkedProjectRecords}
              className="space-y-1"
              emptyText="Keine Verknüpfung"
            />
            {upload.project?.externalShareEnabled &&
              (canExternallyShareUpload(upload) ? (
                <form.AppField name="externalShareEnabled">
                  {(field) => (
                    <field.Switch
                      label="Externe Freigabe"
                      help="Bei externer Freigabe können alle Personen mit dem geheimen Link dieses Dokument sehen."
                      stateLabels={{ off: "Nicht freigegeben", on: "Extern freigegeben" }}
                      trackClassNames={{ off: "bg-gray-200", on: "bg-orange-500" }}
                    />
                  )}
                </form.AppField>
              ) : (
                <div className="space-y-1">
                  <h4 className="text-sm font-medium text-gray-700">Externe Freigabe</h4>
                  <p className="text-sm text-gray-500">Während der Kollaboration nicht möglich</p>
                </div>
              ))}
          </div>
          <UploadSubsectionFields
            projectSlug={projectSlug}
            acquisitionAreas={acquisitionAreasData}
            landAcquisitionModuleEnabled={upload.project?.landAcquisitionModuleEnabled ?? false}
            subsubsections={subsubsectionsData}
          />
          <TagsFormSection projectSlug={projectSlug} showManageLink />
          {upload.id && (
            <SummaryField
              projectSlug={projectSlug}
              uploadId={upload.id}
              mimeType={upload.mimeType}
              isGeneratingSummary={isGeneratingSummary}
              setIsGeneratingSummary={setIsGeneratingSummary}
              isAiEnabled={upload.project?.aiEnabled ?? false}
              initialSummary={upload.summary}
            />
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Standort</label>
            <p className="mb-2 text-sm text-gray-500">
              Dokumente und Bilder lassen sich unabhängig von Planungsabschnitten oder Maßnahmen auf
              der Karte verorten. <br />
              Sobald ein Standort gesetzt ist, erscheint das Dokument auf der Karte.
            </p>
            <UploadLocationMap projectSlug={projectSlug} excludeUploadId={upload.id} />
          </div>

          <LuckyCloudNotice collaborationUrl={upload.collaborationUrl} mimeType={upload.mimeType} />
        </FormShell>
      </div>

      <SuperAdminLuckyCloud upload={upload} projectSlug={projectSlug} />

      <UploadAuthorAndDates
        createdBy={upload.createdBy}
        createdAt={upload.createdAt}
        updatedBy={upload.updatedBy ?? undefined}
        updatedAt={upload.updatedAt ?? undefined}
        variant="aligned"
      />

      <SuperAdminLogData data={{ upload, returnPath, returnText }} />
    </>
  )
}
