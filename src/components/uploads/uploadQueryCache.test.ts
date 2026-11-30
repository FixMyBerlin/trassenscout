import { QueryClient } from "@tanstack/react-query"
import { describe, expect, it } from "vitest"
import { projectRecordQueryOptions } from "@/src/server/projectRecords/projectRecordsQueryOptions"
import { uploadQueryOptions } from "@/src/server/uploads/uploadQueryOptions"
import {
  myUploadsInfiniteQueryOptions,
  uploadsQueryOptions,
} from "@/src/server/uploads/uploadsQueryOptions"
import { uploadsWithSubsectionsQueryOptions } from "@/src/server/uploads/uploadsWithSubsectionsQueryOptions"
import {
  invalidateAfterUploadChange,
  markUploadDeletedInCache,
  restoreUploadInCache,
} from "./uploadQueryCache"

const projectSlug = "demo"

const createQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

describe("uploadQueryCache", () => {
  it("brings a document back when its delete failed", async () => {
    const queryClient = createQueryClient()
    const uploadKey = uploadQueryOptions({ projectSlug, id: 10 }).queryKey
    const listKey = uploadsQueryOptions({ projectSlug }).queryKey
    queryClient.setQueryData(uploadKey, { id: 10 } as never)
    queryClient.setQueryData(listKey, [{ id: 10 }] as never)

    await markUploadDeletedInCache(queryClient, projectSlug, 10)
    await restoreUploadInCache(queryClient, projectSlug, 10)

    expect(queryClient.getQueryData(uploadKey)).toBeUndefined()
    expect(queryClient.getQueryState(listKey)?.isInvalidated).toBe(true)
  })

  it("invalidates the protocol entry detail and the document list used on that page", async () => {
    const queryClient = createQueryClient()
    const projectRecordKey = projectRecordQueryOptions({ projectSlug, id: 1 }).queryKey
    const uploadsWithSubsectionsKey = uploadsWithSubsectionsQueryOptions({
      projectSlug,
      uploadIds: [10],
    }).queryKey

    queryClient.setQueryData(projectRecordKey, { uploads: [{ id: 10 }] } as never)
    queryClient.setQueryData(uploadsWithSubsectionsKey, { uploads: [{ id: 10 }] } as never)

    await invalidateAfterUploadChange(queryClient, projectSlug)

    expect(queryClient.getQueryState(projectRecordKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(uploadsWithSubsectionsKey)?.isInvalidated).toBe(true)
  })

  it("invalidates the bookmark of a Maßnahme, which the server sets when a document is linked", async () => {
    const queryClient = createQueryClient()
    const bookmarkKey = ["subsubsectionBookmarks", "single", { projectSlug, subsubsectionId: 1 }]
    queryClient.setQueryData(bookmarkKey, { bookmarked: false })

    await invalidateAfterUploadChange(queryClient, projectSlug)

    expect(queryClient.getQueryState(bookmarkKey)?.isInvalidated).toBe(true)
  })

  it("invalidates the dashboard document list across projects", async () => {
    const queryClient = createQueryClient()
    const allProjectsKey = myUploadsInfiniteQueryOptions({}).queryKey
    const searchKey = myUploadsInfiniteQueryOptions({ searchterm: "plan" }).queryKey
    const page = { pages: [{ uploads: [{ id: 10 }], nextCursor: null }], pageParams: [null] }

    queryClient.setQueryData(allProjectsKey, page as never)
    queryClient.setQueryData(searchKey, page as never)

    await markUploadDeletedInCache(queryClient, projectSlug, 10)
    await invalidateAfterUploadChange(queryClient, projectSlug)

    expect(queryClient.getQueryData(allProjectsKey)).toEqual(page)
    expect(queryClient.getQueryState(allProjectsKey)?.isInvalidated).toBe(true)
    expect(queryClient.getQueryState(searchKey)?.isInvalidated).toBe(true)
  })

  it("removes the deleted document from upload and protocol-entry caches", async () => {
    const queryClient = createQueryClient()
    const uploadsKey = uploadsQueryOptions({ projectSlug }).queryKey
    const uploadsWithSubsectionsKey = uploadsWithSubsectionsQueryOptions({
      projectSlug,
      uploadIds: [10, 11],
    }).queryKey
    const projectRecordKey = projectRecordQueryOptions({ projectSlug, id: 1 }).queryKey

    queryClient.setQueryData(uploadsKey, [{ id: 10 }, { id: 11 }] as never)
    queryClient.setQueryData(uploadsWithSubsectionsKey, {
      uploads: [{ id: 10 }, { id: 11 }],
    } as never)
    queryClient.setQueryData(projectRecordKey, { uploads: [{ id: 10 }, { id: 11 }] } as never)

    await markUploadDeletedInCache(queryClient, projectSlug, 10)

    expect(queryClient.getQueryData(uploadsKey)).toEqual([{ id: 11 }])
    expect(queryClient.getQueryData(uploadsWithSubsectionsKey)).toEqual({ uploads: [{ id: 11 }] })
    expect(queryClient.getQueryData(projectRecordKey)).toEqual({ uploads: [{ id: 11 }] })
  })
})
