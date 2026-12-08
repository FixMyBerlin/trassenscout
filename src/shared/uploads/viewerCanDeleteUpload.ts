export type ViewerDeletableUpload = {
  createdById: number | null
  updatedById: number | null
  projectRecords: unknown[]
}

// Viewers may delete their own upload until someone else changes it or links it elsewhere.
export const viewerCanDeleteUpload = (upload: ViewerDeletableUpload, userId: number) =>
  upload.createdById === userId &&
  upload.updatedById === userId &&
  upload.projectRecords.length <= 1
