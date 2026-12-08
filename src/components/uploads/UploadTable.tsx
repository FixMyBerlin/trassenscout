import { LinkSlashIcon, MapPinIcon, UserGroupIcon } from "@heroicons/react/24/outline"
import { twJoin } from "tailwind-merge"
import { Link } from "@/src/components/core/components/links/Link"
import { linkStyles } from "@/src/components/core/components/links/styles"
import { useIsInsideModal } from "@/src/components/core/components/Modal"
import { SortableTableHeader } from "@/src/components/core/components/Table/SortableTableHeader"
import {
  tableBodyClassName,
  tableCellClassName,
  tableColumnTiers,
  tableFixedClassName,
  tableHeadCellClassName,
  tableHeadCellRightClassName,
  tableHeadRowClassName,
  tableRowClassName,
} from "@/src/components/core/components/Table/tableClasses"
import { shortTitle } from "@/src/components/core/components/text/titles"
import { ZeroCase } from "@/src/components/core/components/text/ZeroCase"
import { Tooltip } from "@/src/components/core/components/Tooltip/Tooltip"
import { useCurrentReturnTo } from "@/src/components/core/routes/useCurrentPathWithSearch"
import { Prettify } from "@/src/components/core/types"
import { getFullnameWithInstitution } from "@/src/components/core/users/getFullname"
import { formatBerlinTime } from "@/src/components/core/utils/formatBerlinTime"
import { ProjectRecordTagsList } from "@/src/components/project-records/ProjectRecordTagsList"
import { IfUserCanEdit } from "@/src/components/shared/app/memberships/IfUserCan"
import { DeleteUploadButton } from "@/src/components/uploads/DeleteUploadButton"
import { ExternalShareBadge } from "@/src/components/uploads/ExternalShareBadge"
import { useProjectUploadModal } from "@/src/components/uploads/ProjectUploadModalHost"
import { UploadPreviewClickable } from "@/src/components/uploads/UploadPreviewClickable"
import { UploadVerknuepfungen } from "@/src/components/uploads/UploadVerknuepfungen"
import { useCanDeleteUpload } from "@/src/components/uploads/useCanDeleteUpload"
import { isPdf } from "@/src/components/uploads/utils/getFileType"
import { uploadDownloadUrl, uploadUrl } from "@/src/components/uploads/utils/uploadUrl"
import { sortRows } from "@/src/shared/tableSort/sortRows"
import type { TableSort } from "@/src/shared/tableSort/tableSort"
import {
  UPLOAD_TABLE_DEFAULT_SORT,
  type UploadTableSortColumn,
} from "@/src/shared/uploads/searchSchemas"
import { getFilenameFromS3 } from "@/src/shared/uploads/url"
import { uploadSortValues } from "./uploadTableSort"
import type { UploadEditLink, UploadTableUpload } from "./uploadTypes"

/**
 * Column width classes for `table-fixed` layout. Adjust percentages here only.
 * Narrow containers show icon, title, upload date and source (when enabled); tiers add the rest.
 */
const uploadTableColWidths = {
  icon: "w-[14%] @xl:w-[5%]",
  title: {
    default: "min-w-0 w-[50%] @xl:w-[24%]",
    withSource: "min-w-0 w-[34%] @xl:w-[24%]",
    withProject: "min-w-0 w-[50%] @xl:w-[14%]",
  },
  project: `${tableColumnTiers.from768.col} @xl:w-[10%]`,
  location: `${tableColumnTiers.from1024.col} @xl:w-[4%]`,
  uploaded: "w-[36%] @xl:w-[16%]",
  tags: `${tableColumnTiers.from768.col} @xl:w-[18%]`,
  source: "w-[16%] @xl:w-[8%]",
  relations: `${tableColumnTiers.from1024.col} @xl:w-[18%]`,
  actions: `${tableColumnTiers.from576.col} @xl:w-[14%]`,
} as const

type Props = Prettify<{
  // Omit to list several projects.
  projectSlug?: string
  uploads: UploadTableUpload[]
  withAction?: boolean
  withDelete?: boolean
  withRelations: boolean
  withSource?: boolean
  withTags?: boolean
  // Without `sort`, rows keep the given order
  sort?: TableSort<UploadTableSortColumn>
  onSortClick?: (column: UploadTableSortColumn) => void
  onDelete?: (uploadId: number) => Promise<void>
  onRemove?: (uploadId: number) => void
  onTagClick?: (tag: string) => void
}>

export const UploadTable = ({
  projectSlug,
  uploads,
  withAction = true,
  withDelete = false,
  withRelations,
  withSource = false,
  withTags = true,
  sort,
  onSortClick,
  onDelete,
  onRemove,
  onTagClick,
}: Props) => {
  const showProject = projectSlug === undefined
  const sortedUploads = sort
    ? sortRows(uploads, uploadSortValues, sort, UPLOAD_TABLE_DEFAULT_SORT)
    : uploads

  if (!uploads.length) {
    return <ZeroCase small visible={uploads.length} name="Dokumente" verb="hochgeladen" />
  }

  return (
    <div className="w-full overflow-x-auto">
      <div className="not-prose overflow-x-auto border border-gray-200">
        <div className="@container w-full">
          <table className={tableFixedClassName}>
            <colgroup>
              <col className={uploadTableColWidths.icon} />
              <col
                className={
                  showProject
                    ? uploadTableColWidths.title.withProject
                    : withSource
                      ? uploadTableColWidths.title.withSource
                      : uploadTableColWidths.title.default
                }
              />
              {showProject && <col className={uploadTableColWidths.project} />}
              <col className={uploadTableColWidths.location} />
              <col className={uploadTableColWidths.uploaded} />
              {withTags && <col className={uploadTableColWidths.tags} />}
              {withSource && <col className={uploadTableColWidths.source} />}
              {withRelations && <col className={uploadTableColWidths.relations} />}
              <col className={uploadTableColWidths.actions} />
            </colgroup>
            <thead>
              <tr className={tableHeadRowClassName}>
                <th scope="col" className={twJoin(tableHeadCellClassName, "sr-only")}>
                  Vorschau
                </th>
                <SortableTableHeader column="title" sort={sort} onSortClick={onSortClick}>
                  Titel
                </SortableTableHeader>
                {showProject && (
                  <th
                    scope="col"
                    className={twJoin(tableHeadCellClassName, tableColumnTiers.from768.cell)}
                  >
                    Projekt
                  </th>
                )}
                <th
                  scope="col"
                  className={twJoin(tableHeadCellClassName, tableColumnTiers.from1024.cell)}
                >
                  <span className="sr-only">Standort</span>
                </th>
                <SortableTableHeader column="createdAt" sort={sort} onSortClick={onSortClick}>
                  Hochgeladen
                </SortableTableHeader>
                {withTags && (
                  <th
                    scope="col"
                    className={twJoin(tableHeadCellClassName, tableColumnTiers.from768.cell)}
                  >
                    Tags
                  </th>
                )}
                {withSource && (
                  <th scope="col" className={tableHeadCellClassName}>
                    Quelle
                  </th>
                )}
                {withRelations && (
                  <th
                    scope="col"
                    className={twJoin(tableHeadCellClassName, tableColumnTiers.from1024.cell)}
                  >
                    Verknüpfungen
                  </th>
                )}
                <th
                  scope="col"
                  className={twJoin(tableHeadCellRightClassName, tableColumnTiers.from576.cell)}
                >
                  <span className="sr-only">Aktionen</span>
                </th>
              </tr>
            </thead>
            <tbody className={tableBodyClassName}>
              {sortedUploads.map((upload) => {
                const rowProjectSlug = projectSlug ?? upload.project?.slug
                if (!rowProjectSlug) return null

                return (
                  <UploadTableRow
                    key={upload.id}
                    upload={upload}
                    projectSlug={rowProjectSlug}
                    showProject={showProject}
                    withAction={withAction}
                    withDelete={withDelete}
                    withRelations={withRelations}
                    withSource={withSource}
                    withTags={withTags}
                    onDelete={onDelete}
                    onRemove={onRemove}
                    onTagClick={onTagClick}
                  />
                )
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

const UploadTableRow = ({
  upload,
  projectSlug,
  showProject,
  withAction,
  withDelete,
  withRelations,
  withSource,
  withTags,
  onDelete,
  onRemove,
  onTagClick,
}: {
  upload: UploadTableUpload
  projectSlug: string
  showProject: boolean
  withAction: boolean
  withDelete: boolean
  withRelations: boolean
  withSource: boolean
  withTags: boolean
  onDelete?: (uploadId: number) => Promise<void>
  onRemove?: (uploadId: number) => void
  onTagClick?: (tag: string) => void
}) => {
  const hasLocation = upload.latitude !== null && upload.longitude !== null
  const canDelete = useCanDeleteUpload(projectSlug, upload)
  const projectUploadModal = useProjectUploadModal()
  const insideModal = useIsInsideModal()
  // When the table is nested in another modal we keep the whole upload flow
  // (preview *and* edit) local so the surrounding modal stays open; otherwise the
  // hosted edit link would navigate and collapse it.
  const useHostedUploadModal = !insideModal
  const returnTo = useCurrentReturnTo()
  const editLink: UploadEditLink = {
    to: "/$projectSlug/uploads/$uploadId/edit",
    params: { projectSlug, uploadId: String(upload.id) },
    search: returnTo ? { returnTo } : undefined,
  }
  const handleDelete = onDelete
    ? async () => {
        await onDelete(upload.id)
      }
    : undefined
  const filename = getFilenameFromS3(upload.externalUrl)
  const isUploadPdf = isPdf(upload)
  const authorLabel = upload.createdBy
    ? (getFullnameWithInstitution(upload.createdBy) ?? "Unbekannt")
    : null
  return (
    <tr className={tableRowClassName}>
      <td className={twJoin(tableCellClassName, "align-top")}>
        <UploadPreviewClickable
          uploadId={upload.id}
          upload={upload}
          projectSlug={projectSlug}
          size="table"
          editLink={editLink}
          onDeleted={handleDelete}
        />
      </td>
      <td className={twJoin(tableCellClassName, "min-w-0 align-top")}>
        {isUploadPdf ? (
          <Link
            to="/$projectSlug/uploads/$uploadId/view"
            params={{ projectSlug, uploadId: String(upload.id) }}
            search={returnTo ? { returnTo } : undefined}
            className="block min-w-0 break-all"
            title={filename || undefined}
          >
            {filename || "-"}
          </Link>
        ) : (
          <Link
            blank
            href={upload.collaborationUrl ?? uploadUrl(upload, projectSlug)}
            className="block min-w-0 break-all"
            title={filename || undefined}
          >
            {filename || "-"}
          </Link>
        )}
        <ExternalShareBadge upload={upload} className="mt-0.5 block" />
      </td>
      {showProject && (
        <td className={twJoin("align-top", tableColumnTiers.from768.cell, tableCellClassName)}>
          <Link to="/$projectSlug/uploads" params={{ projectSlug }} className="break-all">
            {shortTitle(projectSlug)}
          </Link>
        </td>
      )}
      <td className={twJoin("align-top", tableColumnTiers.from1024.cell, tableCellClassName)}>
        {hasLocation && (
          <div className="flex items-center justify-center">
            <Tooltip content="Ist Geolokalisiert">
              <MapPinIcon className="size-4 text-gray-400" />
            </Tooltip>
          </div>
        )}
      </td>
      <td className={twJoin("align-top text-gray-500", tableCellClassName)}>
        <div className="whitespace-nowrap">
          {formatBerlinTime(upload.createdAt, "dd.MM.yyyy, HH:mm")}
        </div>
        {upload.createdBy && (
          <span
            className="inline-block max-w-28 truncate @xl:max-w-[150px]"
            title={authorLabel || undefined}
          >
            {authorLabel}
          </span>
        )}
      </td>
      {withTags && (
        <td
          className={twJoin(
            "align-top text-gray-500",
            tableColumnTiers.from768.cell,
            tableCellClassName,
          )}
        >
          <ProjectRecordTagsList
            tags={"tags" in upload ? upload.tags : []}
            isInteractive={Boolean(onTagClick)}
            onTagClick={onTagClick}
          />
        </td>
      )}
      {withSource && (
        <td className={twJoin("align-top whitespace-nowrap text-gray-500", tableCellClassName)}>
          {upload.source ?? "-"}
        </td>
      )}
      {withRelations && (
        <td
          className={twJoin(
            "align-top text-gray-500",
            tableColumnTiers.from1024.cell,
            tableCellClassName,
          )}
        >
          <UploadVerknuepfungen
            projectSlug={projectSlug}
            landAcquisitionModuleEnabled={upload.project?.landAcquisitionModuleEnabled ?? false}
            subsubsections={upload.subsubsections}
            acquisitionAreas={upload.acquisitionAreas}
            projectRecords={upload.projectRecords}
            projectRecordEmail={upload.projectRecordEmail}
            surveyResponse={null}
          />
        </td>
      )}
      <td
        className={twJoin(
          "align-top text-sm font-medium whitespace-nowrap",
          tableColumnTiers.from576.cell,
          tableCellClassName,
        )}
      >
        <div className="flex flex-col items-end gap-3">
          {upload.collaborationUrl && (
            <Link
              blank
              button
              href={upload.collaborationUrl}
              icon={<UserGroupIcon className="size-4 text-yellow-400" />}
              className="px-3 py-2 text-sm"
            >
              Kollaboration
            </Link>
          )}
          {!upload.collaborationUrl && (
            <Link icon="download" href={uploadDownloadUrl(upload, projectSlug)}>
              Download
            </Link>
          )}
          {onRemove && (
            <IfUserCanEdit projectSlug={projectSlug}>
              <button
                type="button"
                onClick={() => onRemove(upload.id)}
                className={twJoin(linkStyles, "inline-flex items-center justify-center gap-1")}
                title="Verknüpfung entfernen – das Dokument bleibt erhalten"
              >
                <LinkSlashIcon className="size-3.5" />
                Entfernen
              </button>
            </IfUserCanEdit>
          )}
          {withAction && (
            <IfUserCanEdit projectSlug={projectSlug}>
              <Link
                icon="edit"
                to={
                  useHostedUploadModal
                    ? projectUploadModal.getUploadEditHref({
                        uploadId: upload.id,
                        forProjectSlug: projectSlug,
                      })
                    : editLink.to
                }
                params={useHostedUploadModal ? undefined : editLink.params}
                search={useHostedUploadModal ? undefined : editLink.search}
                preload="intent"
                resetScroll={false}
              >
                bearbeiten
              </Link>
            </IfUserCanEdit>
          )}
          {(withAction || withDelete) && handleDelete && canDelete && (
            <DeleteUploadButton
              projectSlug={projectSlug}
              uploadId={upload.id}
              uploadTitle={upload.title}
              uploadLinks={upload}
              unlinkHint={Boolean(onRemove)}
              onDeleted={handleDelete}
            />
          )}
        </div>
      </td>
    </tr>
  )
}
