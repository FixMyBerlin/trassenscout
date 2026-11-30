import { useMutation, useQueryClient } from "@tanstack/react-query"
import { DeleteActionBar } from "@/src/components/core/components/forms/DeleteActionBar"
import { deleteUploadFn } from "@/src/server/uploads/uploads.functions"
import type { ViewerDeletableUpload } from "@/src/shared/uploads/viewerCanDeleteUpload"
import { type UploadLinks, uploadDeletionConfirmMessage } from "./uploadDeletionConfirmMessage"
import {
  invalidateAfterUploadChange,
  markUploadDeletedInCache,
  restoreUploadInCache,
} from "./uploadQueryCache"
import { useCanDeleteUpload } from "./useCanDeleteUpload"

type Props = {
  projectSlug: string
  uploadId: number
  uploadTitle: string
  uploadLinks: UploadLinks
  upload: ViewerDeletableUpload
  returnPath: string
  onDeleted?: () => void | Promise<void>
  variant?: "text" | "icon" | "linkWithIcon"
}

export const DeleteUploadActionBar = ({
  projectSlug,
  uploadId,
  uploadTitle,
  uploadLinks,
  upload,
  returnPath,
  onDeleted,
  variant = "icon",
}: Props) => {
  const canDelete = useCanDeleteUpload(projectSlug, upload)
  const queryClient = useQueryClient()
  const deleteUploadMutation = useMutation({
    mutationFn: deleteUploadFn,
    onError: () => void restoreUploadInCache(queryClient, projectSlug, uploadId),
  })

  const handleDelete = async () => {
    await markUploadDeletedInCache(queryClient, projectSlug, uploadId)
    await deleteUploadMutation.mutateAsync({ data: { projectSlug, id: uploadId } })
    void invalidateAfterUploadChange(queryClient, projectSlug)
  }

  return (
    <DeleteActionBar
      itemTitle={uploadTitle}
      onDelete={handleDelete}
      onDeleted={onDeleted}
      confirmDelete={() => window.confirm(uploadDeletionConfirmMessage(uploadTitle, uploadLinks))}
      returnPath={returnPath}
      projectSlug={projectSlug}
      variant={variant}
      canDelete={canDelete}
    />
  )
}
