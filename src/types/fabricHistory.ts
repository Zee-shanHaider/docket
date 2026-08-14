import type { PdfNativeTextOriginalBounds } from './pdfNativeText'

export type HistoryAction = 'add' | 'modify' | 'delete'

export type HistoryFabricType =
  | 'text'
  | 'signature'
  | 'image'
  | 'shape'
  | 'link'
  | 'form'
  | 'whiteout'
  | 'annotation'

/** `Omit` that distributes over unions so per-variant fields are preserved. */
export type DistributiveOmit<T, K extends PropertyKey> = T extends unknown
  ? Omit<T, K>
  : never

/** Fields shared by every history entry, regardless of `kind`. */
type HistoryEntryBase = {
  id: string
  type: HistoryFabricType
  label: string
  timestamp: Date
  pageNumber: number
}

/** An add / modify / delete of a Fabric overlay object. */
export type FabricHistoryEntry = HistoryEntryBase & {
  kind: 'fabric'
  action: HistoryAction
  /** Stable id stored on `target.data.fabricHistoryId`. */
  fabricObjectId: string
  snapshot: string
}

/**
 * Deletion of an embedded PDF image. The image is hidden by a pixel-sampled
 * masked region (not a Fabric object), so the entry carries that region
 * rather than a serialized object.
 */
export type MaskedRegionHistoryEntry = HistoryEntryBase & {
  kind: 'maskedRegion'
  action: 'delete'
  bounds: PdfNativeTextOriginalBounds
  fill: string
}

export type HistoryEntry = FabricHistoryEntry | MaskedRegionHistoryEntry
