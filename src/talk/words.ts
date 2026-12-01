// What the buyers say, shown over their heads (src/farm/Visitors.tsx draws it in their balloon): the line their moment
// chose, for a few seconds, whether or not it was also said out loud (half play muted, and a voice is only now and
// then: src/talk/rules.ts). Keyed by the buyer; timed on the farm's clock, so a frozen farm keeps what it shows.

/** How long words stay over a head (s of the farm's clock). */
export const WORDS_FOR = 4.5

const words = new Map<number, { text: string; at: number }>()

/** Buyer `id` says `text` now (`at`, the farm's clock). */
export function showWords(id: number, text: string, at: number) {
  words.set(id, { text, at })
}

/** What buyer `id` is saying at `now` (null: nothing, or it was said too long ago). */
export function wordsOf(id: number, now: number): string | null {
  const w = words.get(id)
  if (!w) return null
  if (now - w.at > WORDS_FOR || now < w.at) {
    words.delete(id)
    return null
  }
  return w.text
}

/** Everything said is forgotten (a farm loaded or switched). */
export function clearWords() {
  words.clear()
}
