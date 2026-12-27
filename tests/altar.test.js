import { describe, it, expect } from 'vitest'
import { RUNE_DEFINITIONS, RuneAltar, createRuneAltar } from '../src/altar.js'

describe('RuneAltar', () => {
  it('stores its identity and starts dark', () => {
    const altar = new RuneAltar({ id: 'ash', sealName: 'Ash', icon: '♨', order: 2 })

    expect(altar.id).toBe('ash')
    expect(altar.name).toBe('Ash Altar')
    expect(altar.icon).toBe('♨')
    expect(altar.order).toBe(2)
    expect(altar.isLit).toBe(false)
  })

  it('wakes only once and can be reset', () => {
    const altar = createRuneAltar()

    expect(altar.wake()).toBe(true)
    expect(altar.isLit).toBe(true)
    expect(altar.wake()).toBe(false)
    expect(altar.reset()).toBe(altar)
    expect(altar.isLit).toBe(false)
  })

  it('describes both the sleeping and awake state', () => {
    const altar = createRuneAltar({ sealName: 'Flame', icon: '✹' })

    expect(altar.describe()).toContain('dark and cold')

    altar.wake()

    expect(altar.describe()).toContain('awake')
    expect(altar.describe()).toContain('Flame')
  })

  it('ships three distinct rune definitions', () => {
    expect(RUNE_DEFINITIONS.map((entry) => entry.sealName)).toEqual(['Moon', 'Ash', 'Flame'])
    expect(new Set(RUNE_DEFINITIONS.map((entry) => entry.icon)).size).toBe(3)
  })
})
