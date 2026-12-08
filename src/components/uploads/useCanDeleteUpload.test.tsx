// @vitest-environment jsdom

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import { describe, expect, test, vi } from "vitest"
import type { ViewerDeletableUpload } from "@/src/shared/uploads/viewerCanDeleteUpload"
import { useCanDeleteUpload } from "./useCanDeleteUpload"

const { useUserCan } = vi.hoisted(() => ({ useUserCan: vi.fn() }))

vi.mock("@/src/components/shared/app/memberships/hooks/useUserCan", () => ({ useUserCan }))
vi.mock("@/src/server/users/usersQueryOptions", () => ({
  currentUserQueryOptions: () => ({ queryKey: ["currentUser"], queryFn: async () => ({ id: 7 }) }),
}))

const ownUpload = { createdById: 7, updatedById: 7, projectRecords: [{ id: 1 }] }

const canDelete = (upload: ViewerDeletableUpload) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  queryClient.setQueryData(["currentUser"], { id: 7 })
  const { result } = renderHook(() => useCanDeleteUpload("rs8", upload), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
  return result.current
}

describe("useCanDeleteUpload", () => {
  test("editors may delete every upload", () => {
    useUserCan.mockReturnValue({ view: true, edit: true })

    expect(canDelete({ ...ownUpload, createdById: 8, updatedById: null })).toBe(true)
  })

  test("viewers may delete their own upload until someone else changes or links it", () => {
    useUserCan.mockReturnValue({ view: true, edit: false })

    expect(canDelete(ownUpload)).toBe(true)
    expect(canDelete({ ...ownUpload, createdById: 8 })).toBe(false)
    expect(canDelete({ ...ownUpload, createdById: null })).toBe(false)
    // The server hides who else changed it, so updatedById arrives as null.
    expect(canDelete({ ...ownUpload, updatedById: null })).toBe(false)
    expect(canDelete({ ...ownUpload, projectRecords: [{ id: 1 }, { id: 2 }] })).toBe(false)
  })
})
