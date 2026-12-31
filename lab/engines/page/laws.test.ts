import { expect, it } from 'vitest'
import { laws, type Law } from '../../physics/laws.mjs'

it('what the page says of the code is in the code: every law that exists shows its lines', () => {
  const l = laws()
  expect(l.filter((q) => q.state === 'works').length).toBeGreaterThan(5)
  for (const q of l) for (const p of q.proof) expect(p.line, `${q.id} ${p.file}`).toBeGreaterThan(0)
})
it('a law whose code went away, or that shows none, is told', () => {
  const law = (more: Partial<Law>) => ({
    id: 'a',
    name: 'א',
    state: 'works',
    needs: ['משקל'],
    gives: ['נדנוד'],
    formula: '',
    why: '',
    proof: [{ file: 'lab/physics/laws.mjs', text: 'nobody wrote this', says: '' }],
    ...more,
  })
  // (this very file is not the one it is looked for in)
  expect(() => laws([law({})])).toThrow(/not in lab\/physics\/laws\.mjs any more/)
  expect(() => laws([law({ proof: [] })])).toThrow(/shows no line/)
  expect(() => laws([law({ state: 'easy', proof: [] })])).not.toThrow()
  expect(() => laws([law({ state: 'free', of: 'nobody', proof: [] })])).toThrow(/stands on no law/)
})
