export type SavedStamp = {
  id: string
  subject: string
  author: string
  /** ISO timestamp string when the stamp was created. */
  createdAt: string
  /** Hex color used for border + text. */
  color: string
  /** Pre-rendered PNG data URL for placement on the canvas. */
  dataUrl: string
}

export type PendingStampInsert = {
  dataUrl: string
  fileName: string
}
