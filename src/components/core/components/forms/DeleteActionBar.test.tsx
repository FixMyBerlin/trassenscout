// @vitest-environment jsdom

import { render, screen } from "@testing-library/react"
import { describe, expect, test, vi } from "vitest"
import { DeleteActionBar } from "./DeleteActionBar"

const { useUserCan } = vi.hoisted(() => ({ useUserCan: vi.fn() }))

vi.mock("@/src/components/shared/app/memberships/hooks/useUserCan", () => ({ useUserCan }))
vi.mock("@tanstack/react-router", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@tanstack/react-router")>()),
  useNavigate: () => vi.fn(),
}))

const renderBar = (canDelete?: boolean) =>
  render(
    <DeleteActionBar
      itemTitle="Lageplan.pdf"
      returnPath="/"
      variant="linkWithIcon"
      canDelete={canDelete}
    />,
  )

describe("DeleteActionBar", () => {
  test("canDelete shows the button without edit rights", () => {
    useUserCan.mockReturnValue({ view: true, edit: false })
    renderBar(true)

    expect(screen.getByRole("button", { name: /Löschen/ })).toBeInTheDocument()
  })

  test("without canDelete only editors get the button", () => {
    useUserCan.mockReturnValue({ view: true, edit: false })
    renderBar()

    expect(screen.queryByRole("button")).toBeNull()
  })
})
