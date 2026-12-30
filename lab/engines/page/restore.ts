import type { PlaceStage } from '../place/stage'

// The place tab's own panel for putting a place right in steps: what is shown of base/restore.ts.

/** Rows for the panel, for the place that stands now; `again`: draws the panel anew. None: nothing to put right. */
export function restoring(_stage: PlaceStage | null, _again: () => void): HTMLElement[] {
  return []
}
