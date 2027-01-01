export type Proof = { file: string; text: string; says: string; line: number }
export type State = 'works' | 'byhand' | 'free' | 'easy' | 'harder'
export type Law = {
  id: string
  name: string
  state: State
  /** the laws it is made of (laws/<id>), each with a switch; none: it has no switch yet */
  made?: import('./switch').LawId[]
  /** what it stands under, among those worth defining */
  group?: string
  /** in the game, or only in the lab yet */
  where?: 'game' | 'lab'
  /** the law that works today and could give this one too */
  of?: string
  needs: string[]
  gives: string[]
  formula: string
  math?: string
  why: string
  proof: Proof[]
  test?: string | null
  define?: string
  minutes?: [number, number]
  basis?: string
  better?: { how: string; why: string; saves: string } | null
  with?: string[]
  sure?: string
  sources?: string[]
}
export function laws(rows?: unknown[]): Law[]
