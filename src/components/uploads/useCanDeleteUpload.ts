import { useQuery } from "@tanstack/react-query"
import { useUserCan } from "@/src/components/shared/app/memberships/hooks/useUserCan"
import { currentUserQueryOptions } from "@/src/server/users/usersQueryOptions"
import {
  type ViewerDeletableUpload,
  viewerCanDeleteUpload,
} from "@/src/shared/uploads/viewerCanDeleteUpload"

export const useCanDeleteUpload = (projectSlug: string, upload: ViewerDeletableUpload) => {
  const userCan = useUserCan(projectSlug)
  const { data: user } = useQuery(currentUserQueryOptions())
  return userCan.edit || (userCan.view && user != null && viewerCanDeleteUpload(upload, user.id))
}
