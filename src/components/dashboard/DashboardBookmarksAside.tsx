import { DocumentTextIcon, PaperClipIcon } from "@heroicons/react/24/outline"
import { twJoin } from "tailwind-merge"
import type { SubsubsectionTableRow } from "@/src/components/abschnitte/SubsubsectionTable"
import { Link } from "@/src/components/core/components/links/Link"
import { SubsubsectionIcon } from "@/src/components/core/components/Map/Icons/SubsubsectionIcon"
import { stepContentClassName } from "@/src/components/core/components/PageHeader/Breadcrumb"
import { PageHeaderInfo } from "@/src/components/core/components/PageHeader/PageHeaderInfo"
import { PageHeaderLayout } from "@/src/components/core/components/PageHeader/PageHeaderLayout"
import { PageHeaderRowActions } from "@/src/components/core/components/PageHeader/PageHeaderRowActions"
import { shortTitle } from "@/src/components/core/components/text/titles"
import { ZeroCase } from "@/src/components/core/components/text/ZeroCase"
import { getFullname } from "@/src/components/core/users/getFullname"
import { formatBerlinTime } from "@/src/components/core/utils/formatBerlinTime"
import { BookmarksInfo } from "@/src/components/dashboard/BookmarksInfo"
import { BOOKMARKS_EMPTY_IN_PROJECT } from "@/src/components/dashboard/dashboardBookmarks"
import { OpenTaskCount } from "@/src/components/dashboard/OpenTaskCount"

type Props = {
  /** Empty only while a project is selected: the column needs a bookmark somewhere. */
  rows: (SubsubsectionTableRow & { openTaskCount: number })[]
  showProject: boolean
}

export const DashboardBookmarksAside = ({ rows, showProject }: Props) => {
  return (
    <>
      <PageHeaderLayout
        row1={{
          left: <h2 className={stepContentClassName}>Meine Maßnahmen</h2>,
          right: (
            <PageHeaderRowActions>
              <PageHeaderInfo>
                <BookmarksInfo />
              </PageHeaderInfo>
            </PageHeaderRowActions>
          ),
        }}
      />
      {rows.length ? (
        <>
          <ul
            className={twJoin(
              "grid gap-x-4",
              showProject
                ? "grid-cols-[auto_minmax(0,1fr)_auto_auto]"
                : "grid-cols-[auto_minmax(0,1fr)_auto]",
            )}
          >
            {rows.map((row) => {
              const editor = getFullname(row.updatedBy)
              return (
                <li
                  key={row.id}
                  className="col-span-full grid grid-cols-subgrid border-b border-gray-200"
                >
                  <Link
                    to="/$projectSlug/abschnitte/$subsectionSlug/fuehrung/$subsubsectionSlug"
                    params={{
                      projectSlug: row.project.slug,
                      subsectionSlug: row.subsection.slug,
                      subsubsectionSlug: row.slug,
                    }}
                    classNameOverwrites="col-span-full grid grid-cols-subgrid items-center px-4 py-3 text-gray-900 hover:bg-gray-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500"
                  >
                    <SubsubsectionIcon slug={row.slug} />
                    <div className="min-w-0">
                      {row.subTitle ? (
                        <div className="line-clamp-2 text-sm font-medium wrap-break-word hyphens-auto">
                          {row.subTitle}
                        </div>
                      ) : null}
                      <div className="mt-0.5 text-xs text-gray-500">
                        Zuletzt bearbeitet: {formatBerlinTime(row.updatedAt, "dd.MM.yyyy, HH:mm")}
                        {editor ? ` ${editor}` : null}
                      </div>
                      <div className="mt-0.5 text-xs">
                        <OpenTaskCount count={row.openTaskCount} />
                      </div>
                    </div>
                    {showProject ? (
                      <span className="rounded-sm bg-gray-100 px-2 py-1 text-xs font-medium text-gray-600">
                        {shortTitle(row.project.slug)}
                      </span>
                    ) : null}
                    <div className="flex flex-col gap-2 text-xs text-gray-700 tabular-nums">
                      <span className="flex items-center gap-1">
                        <DocumentTextIcon className="size-4 shrink-0" />
                        <span className="sr-only">Protokolle: </span>
                        {row.projectRecordCount}
                      </span>
                      <span className="flex items-center gap-1">
                        <PaperClipIcon className="size-4 shrink-0" />
                        <span className="sr-only">Dokumente: </span>
                        {row.uploadCount}
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
          <div className="px-4 py-3">
            <Link to="/dashboard/bookmarks" className="text-sm font-medium">
              Alle anzeigen
            </Link>
          </div>
        </>
      ) : (
        <div className="px-4 py-3">
          <ZeroCase small visible text={BOOKMARKS_EMPTY_IN_PROJECT} />
        </div>
      )}
    </>
  )
}
