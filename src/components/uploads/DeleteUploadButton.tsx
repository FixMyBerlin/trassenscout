import { TrashIcon } from "@heroicons/react/24/outline"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { twJoin } from "tailwind-merge"
import { linkIcons } from "@/src/components/core/components/links/Link"
import { linkStyles } from "@/src/components/core/components/links/styles"
import { deleteUploadFn } from "@/src/server/uploads/uploads.functions"
import { type UploadLinks, uploadDeletionConfirmMessage } from "./uploadDeletionConfirmMessage"
import {
  invalidateAfterUploadChange,
  markUploadDeletedInCache,
  restoreUploadInCache,
} from "./uploadQueryCache"

type Props = {
  projectSlug: string
  uploadId: number
  uploadTitle: string
  uploadLinks: UploadLinks
  unlinkHint?: boolean
  onDeleted: () => Promise<void> | void
  variant?: "link" | "icon" | "linkWithIcon"
  className?: string
}

export const DeleteUploadButton = ({
  projectSlug,
  uploadId,
  uploadTitle,
  uploadLinks,
  unlinkHint,
  onDeleted,
  variant = "linkWithIcon",
  className,
}: Props) => {
  const queryClient = useQueryClient()
  const deleteUploadMutation = useMutation({
    mutationFn: deleteUploadFn,
    onError: () => void restoreUploadInCache(queryClient, projectSlug, uploadId),
  })

  const handleDelete = async () => {
    if (!window.confirm(uploadDeletionConfirmMessage(uploadTitle, uploadLinks, { unlinkHint }))) {
      return
    }

    try {
      await markUploadDeletedInCache(queryClient, projectSlug, uploadId)
      await deleteUploadMutation.mutateAsync({ data: { projectSlug, id: uploadId } })
      // The caches were already patched optimistically above; do not hold the modal
      // open until every linked list has refetched.
      void invalidateAfterUploadChange(queryClient, projectSlug)
      await onDeleted()
    } catch (error) {
      console.error("Error deleting upload:", error)
      alert("Beim Löschen ist ein Fehler aufgetreten. Eventuell existieren noch verknüpfte Daten.")
    }
  }

  const variantButton = {
    icon: (
      <button
        type="button"
        onClick={handleDelete}
        className={twJoin(linkStyles, "cursor-pointer", className)}
        title="Dokument löschen"
      >
        <TrashIcon className="size-5" />
      </button>
    ),
    link: (
      <button
        type="button"
        onClick={handleDelete}
        className={twJoin(
          "inline-flex cursor-pointer items-center justify-center gap-1",
          linkStyles,
          className,
        )}
      >
        Dokument löschen
      </button>
    ),
    linkWithIcon: (
      <button
        type="button"
        onClick={handleDelete}
        className={twJoin(
          "inline-flex cursor-pointer items-center justify-center gap-1",
          linkStyles,
          className,
        )}
      >
        {linkIcons["delete"]}
        Löschen
      </button>
    ),
  }

  return variantButton[variant]
}
