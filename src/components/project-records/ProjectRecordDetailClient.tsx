import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { pageContentPaddingClassName } from "@/src/components/core/components/PageHeader/pageContentPadding"
import { ProjectRecordCommentsSection } from "@/src/components/project-records/ProjectRecordCommentsSection"
import { CreateEditReviewHistory } from "@/src/components/project-records/ProjectRecordCreateEditReviewHistory"
import { ProjectRecordNeedsReviewBanner } from "@/src/components/project-records/ProjectRecordNeedsReviewBanner"
import { ProjectRecordSummary } from "@/src/components/project-records/ProjectRecordSummary"
import { useIsProjectLeadOrAdmin } from "@/src/components/shared/app/memberships/hooks/useIsProjectLeadOrAdmin"
import { ProjectUploadDropzone } from "@/src/components/uploads/ProjectUploadDropzone"
import { UploadDropzoneContainer } from "@/src/components/uploads/UploadDropzoneContainer"
import { invalidateAfterUploadChange } from "@/src/components/uploads/uploadQueryCache"
import { UploadTable } from "@/src/components/uploads/UploadTable"
import { ProjectRecordReviewState } from "@/src/prisma/generated/browser"
import { projectRecordQueryOptions } from "@/src/server/projectRecords/projectRecordsQueryOptions"
import type { ProjectRecord } from "@/src/server/projectRecords/types"
import { uploadsWithSubsectionsQueryOptions } from "@/src/server/uploads/uploadsWithSubsectionsQueryOptions"

type Props = {
  initialProjectRecord: ProjectRecord
  needsReviewEditHref?: string
}

const ProjectRecordQuickUpload = ({
  projectSlug,
  projectRecordId,
  onUploaded,
}: {
  projectSlug: string
  projectRecordId: number
  onUploaded: () => void
}) => {
  return (
    <div className="mt-4">
      <label className="sr-only mb-2 block text-sm font-medium text-gray-700">
        Dokumente ergänzen
      </label>
      <UploadDropzoneContainer className="h-36 rounded-md p-0">
        <ProjectUploadDropzone
          projectSlug={projectSlug}
          fillContainer
          projectRecordIds={[projectRecordId]}
          onUploadComplete={async () => {
            onUploaded()
          }}
        />
      </UploadDropzoneContainer>
    </div>
  )
}

export const ProjectRecordDetailClient = ({ initialProjectRecord, needsReviewEditHref }: Props) => {
  // From the entry, not the path: the dashboard shows this too, with no project in its URL.
  const projectSlug = initialProjectRecord.project.slug
  const queryClient = useQueryClient()
  const { data: projectRecord = initialProjectRecord } = useQuery({
    ...projectRecordQueryOptions({ projectSlug, id: initialProjectRecord.id }),
    initialData: initialProjectRecord,
  })
  const canConfirm = useIsProjectLeadOrAdmin(projectRecord.project)
  const refreshProjectRecord = () => {
    void invalidateAfterUploadChange(queryClient, projectSlug)
  }

  const uploadIds = projectRecord.uploads.map((upload) => upload.id)
  const { data: uploadsData } = useQuery({
    ...uploadsWithSubsectionsQueryOptions({
      projectSlug,
      uploadIds,
    }),
    enabled: uploadIds.length > 0,
    placeholderData: keepPreviousData,
  })
  const projectRecordUploads = (uploadsData?.uploads ?? []).filter((upload) =>
    uploadIds.includes(upload.id),
  )

  const needsReview = projectRecord.reviewState !== ProjectRecordReviewState.APPROVED

  const projectRecordUploadsSection = (
    <>
      <UploadTable
        projectSlug={projectSlug}
        withAction={false}
        withDelete
        withRelations={false}
        uploads={projectRecordUploads}
        // Passing `onDelete` shows the delete action; the refresh itself is done by
        // DeleteUploadButton via invalidateAfterUploadChange.
        onDelete={async () => {}}
      />
      <ProjectRecordQuickUpload
        projectSlug={projectSlug}
        projectRecordId={projectRecord.id}
        onUploaded={refreshProjectRecord}
      />
    </>
  )

  return (
    <>
      {needsReview && (
        <ProjectRecordNeedsReviewBanner
          withAction={canConfirm}
          editHref={needsReviewEditHref}
          projectSlug={projectSlug}
          projectRecordId={projectRecord.id}
        />
      )}
      <div className={pageContentPaddingClassName}>
        <ProjectRecordSummary
          projectRecord={projectRecord}
          uploadsSection={projectRecordUploadsSection}
        />
      </div>
      <CreateEditReviewHistory projectRecord={projectRecord} />
      <ProjectRecordCommentsSection projectRecord={projectRecord} />
    </>
  )
}
