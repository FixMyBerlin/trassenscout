import { ChatBubbleBottomCenterTextIcon, PaperClipIcon } from "@heroicons/react/24/outline"
import { format } from "date-fns"
import { de } from "date-fns/locale/de"
import { twJoin } from "tailwind-merge"
import { Link } from "@/src/components/core/components/links/Link"
import {
  tableBodyClassName,
  tableCellClassName,
  tableColumnTiers,
  tableFixedClassName,
  tableHeadCellClassName,
  tableHeadRowClassName,
  tableRowClassName,
} from "@/src/components/core/components/Table/tableClasses"
import { TableWrapper } from "@/src/components/core/components/Table/TableWrapper"
import { shortTitle } from "@/src/components/core/components/text/titles"
import { ZeroCase } from "@/src/components/core/components/text/ZeroCase"
import { ProjectRecordAssignedToPill } from "@/src/components/project-records/ProjectRecordAssignedToPill"
import { ProjectRecordEditingStateIndicator } from "@/src/components/project-records/ProjectRecordEditingStateIndicator"
import { useProjectRecordModal } from "@/src/components/project-records/ProjectRecordModalHost"
import { ProjectRecordTagsList } from "@/src/components/project-records/ProjectRecordTagsList"
import { ProjectRecordVerknuepfungen } from "@/src/components/project-records/ProjectRecordVerknuepfungen"
import { ProjectRecordEditingState } from "@/src/prisma/generated/browser"
import type { MyAssignedRecord } from "@/src/server/projectRecords/types"

type Props = {
  records: MyAssignedRecord[]
  /** Dashboard lists span projects. A project page already names the project. */
  showProject?: boolean
  onTagClick?: (tag: string) => void
}

const assignedRecordsTableColWidths = {
  editingState: "w-8",
  date: "w-24 @3xl:w-[13%]",
  project: "hidden @xl:table-column @xl:w-[12%]",
  relations: tableColumnTiers.from1024.col,
  tags: "hidden @xl:table-column @xl:w-[16%]",
  assignedTo: "hidden @xl:table-column @xl:w-[17%]",
  documents: "w-14 @4xl:w-24",
} as const

const assignmentNote = (record: MyAssignedRecord) => {
  if (record.assignedAt) return `zugewiesen am ${format(record.assignedAt, "P", { locale: de })}`
  return record.assignedTo ? "Zuweisung unbekannt" : "nicht zugewiesen"
}

const dateOrDash = (value: Date | null) =>
  value ? format(value, "P", { locale: de }) : <span className="text-gray-400">–</span>

export const AssignedRecordsTable = ({ records, showProject = true, onTagClick }: Props) => {
  const { getProjectRecordDetailHref } = useProjectRecordModal()

  if (!records.length) {
    return <ZeroCase visible text="Keine Aufgaben für diese Auswahl." />
  }

  return (
    <TableWrapper>
      <div className="@container w-full">
        <table className={twJoin(tableFixedClassName, "w-full")}>
          <colgroup>
            <col className={assignedRecordsTableColWidths.editingState} />
            <col className={assignedRecordsTableColWidths.date} />
            <col />
            {showProject ? <col className={assignedRecordsTableColWidths.project} /> : null}
            <col className={assignedRecordsTableColWidths.relations} />
            <col className={assignedRecordsTableColWidths.tags} />
            <col className={assignedRecordsTableColWidths.assignedTo} />
            <col className={assignedRecordsTableColWidths.documents} />
          </colgroup>
          <thead>
            <tr className={tableHeadRowClassName}>
              <th scope="col" className={twJoin(tableHeadCellClassName, "sr-only")}>
                Status
              </th>
              <th scope="col" className={tableHeadCellClassName}>
                Datum
              </th>
              <th scope="col" className={tableHeadCellClassName}>
                Titel
              </th>
              {showProject ? (
                <th scope="col" className={twJoin(tableHeadCellClassName, "hidden @xl:table-cell")}>
                  Projekt
                </th>
              ) : null}
              <th
                scope="col"
                className={twJoin(tableHeadCellClassName, tableColumnTiers.from1024.cell)}
              >
                Verknüpfungen
              </th>
              <th scope="col" className={twJoin(tableHeadCellClassName, "hidden @xl:table-cell")}>
                Tags
              </th>
              <th scope="col" className={twJoin(tableHeadCellClassName, "hidden @xl:table-cell")}>
                Zugewiesen
              </th>
              <th scope="col" className={twJoin(tableHeadCellClassName, "sr-only")}>
                Dokumente
              </th>
            </tr>
          </thead>

          <tbody className={tableBodyClassName}>
            {records.map((record) => (
              <tr
                key={record.id}
                className={twJoin(
                  tableRowClassName,
                  record.editingState === ProjectRecordEditingState.COMPLETED &&
                    "bg-gray-50/90 text-gray-500",
                )}
              >
                <td className={twJoin(tableCellClassName, "pr-0 align-top")}>
                  <ProjectRecordEditingStateIndicator
                    editingState={record.editingState}
                    variant="table"
                  />
                </td>
                <td className={twJoin(tableCellClassName, "align-top leading-tight")}>
                  {dateOrDash(record.date)}
                  <br />
                  <span className="text-xs text-gray-500">{assignmentNote(record)}</span>
                </td>
                <td
                  className={twJoin(tableCellClassName, "align-top wrap-break-word hyphens-auto")}
                >
                  {/* Opens over the list, the same way an entry opens from a Maßnahme. */}
                  <Link
                    className="w-full"
                    to={getProjectRecordDetailHref({
                      projectRecordId: record.id,
                      forProjectSlug: record.project.slug,
                    })}
                    resetScroll={false}
                    title={record.title}
                  >
                    {record.title}
                  </Link>
                </td>
                {showProject ? (
                  <td
                    className={twJoin(
                      tableCellClassName,
                      "hidden align-top wrap-break-word @xl:table-cell",
                    )}
                  >
                    <Link to="/$projectSlug" params={{ projectSlug: record.project.slug }}>
                      {shortTitle(record.project.slug)}
                    </Link>
                  </td>
                ) : null}
                <td
                  className={twJoin(
                    tableCellClassName,
                    "align-top wrap-anywhere hyphens-auto",
                    tableColumnTiers.from1024.cell,
                  )}
                >
                  <ProjectRecordVerknuepfungen
                    projectSlug={record.project.slug}
                    landAcquisitionModuleEnabled={record.project.landAcquisitionModuleEnabled}
                    subsubsection={record.subsubsection}
                    subsubsections={record.subsubsections}
                    acquisitionArea={record.acquisitionArea}
                    acquisitionAreas={record.acquisitionAreas}
                  />
                </td>
                <td
                  className={twJoin(
                    tableCellClassName,
                    "hidden align-top wrap-anywhere hyphens-auto @xl:table-cell",
                  )}
                >
                  <ProjectRecordTagsList
                    tags={record.tags}
                    isInteractive={Boolean(onTagClick)}
                    onTagClick={onTagClick}
                  />
                </td>
                <td
                  className={twJoin(tableCellClassName, "hidden min-w-0 align-top @xl:table-cell")}
                >
                  <div className="flex max-w-full min-w-0 items-center">
                    {record.assignedTo && (
                      <ProjectRecordAssignedToPill assignedTo={record.assignedTo} variant="list" />
                    )}
                  </div>
                </td>
                <td className={twJoin(tableCellClassName, "pl-0 align-top")}>
                  <div className="flex flex-col items-end gap-1 text-xs tabular-nums @4xl:flex-row @4xl:items-center @4xl:justify-end @4xl:gap-3">
                    <span className="flex items-center gap-1">
                      <PaperClipIcon className="size-4 shrink-0" />
                      {record._count.uploads}
                    </span>
                    <span className="flex items-center gap-1">
                      <ChatBubbleBottomCenterTextIcon className="size-4 shrink-0" />
                      {record._count.projectRecordComments}
                    </span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </TableWrapper>
  )
}
