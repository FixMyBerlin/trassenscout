import { TrashIcon } from "@heroicons/react/24/outline"
import { useNavigate } from "@tanstack/react-router"
import { twJoin } from "tailwind-merge"
import { blueButtonClassName } from "@/src/components/core/components/buttons/buttonStyles"
import { linkIcons } from "@/src/components/core/components/links/Link"
import { linkStyles } from "@/src/components/core/components/links/styles"
import { frenchQuote } from "@/src/components/core/components/text/quote"
import { useUserCan } from "@/src/components/shared/app/memberships/hooks/useUserCan"
import { resolvedToNavigateOptions } from "@/src/shared/routing/resolvedTo"

type Props = {
  itemTitle: string
  onDelete?: () => Promise<unknown>
  onClick?: () => Promise<unknown> | void
  onDeleted?: () => void | Promise<void>
  confirmDelete?: () => boolean
  returnPath: string
  variant?: "text" | "icon" | "linkWithIcon"
  projectSlug?: string
  canDelete?: boolean
}

export const DeleteActionBar = ({
  itemTitle,
  onDelete,
  onClick,
  onDeleted,
  confirmDelete,
  returnPath,
  variant = "icon",
  projectSlug,
  canDelete,
}: Props) => {
  const navigate = useNavigate()
  const userCanEdit = useUserCan(projectSlug).edit

  const handleDelete = async () => {
    if (onClick) {
      try {
        await onClick()
      } catch (error) {
        console.error(`Error deleting ${itemTitle}:`, error)
        alert(
          "Beim Löschen ist ein Fehler aufgetreten. Eventuell existieren noch verknüpfte Daten.",
        )
      }
      return
    }

    if (!onDelete) return

    const confirmed = confirmDelete
      ? confirmDelete()
      : window.confirm(`Möchten Sie ${frenchQuote(itemTitle)} wirklich unwiderruflich löschen?`)
    if (!confirmed) return

    try {
      await onDelete()
      if (onDeleted) {
        await onDeleted()
      } else {
        void navigate({ ...resolvedToNavigateOptions(returnPath), replace: true })
      }
    } catch (error) {
      console.error(`Error deleting ${itemTitle}:`, error)
      alert("Beim Löschen ist ein Fehler aufgetreten. Eventuell existieren noch verknüpfte Daten.")
    }
  }

  if (!(canDelete ?? userCanEdit)) return null

  if (variant === "linkWithIcon") {
    return (
      <button
        type="button"
        onClick={handleDelete}
        className={twJoin(
          "inline-flex cursor-pointer items-center justify-center gap-1",
          linkStyles,
        )}
        title={`${itemTitle} löschen`}
      >
        {linkIcons["delete"]}
        Löschen
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={handleDelete}
      className={blueButtonClassName}
      title={`${itemTitle} löschen`}
    >
      {variant === "icon" ? <TrashIcon className="size-5" /> : "Löschen"}
    </button>
  )
}
