import { describe, it, expect } from 'vitest'
import { createRandom, randomInt, pick, shuffled } from '../src/prng.js'

describe('createRandom', () => {
  it('only returns numbers between 0 and 1', () => {
    const random = createRandom(12345)
    const values = Array.from({ length: 200 }, () => random())

    values.forEach((value) => {
      expect(value).toBeGreaterThanOrEqual(0)
      expect(value).toBeLessThan(1)
    })
  })

  it('returns the same sequence for the same seed', () => {
    const first = createRandom(7)
    const second = createRandom(7)

    expect(first()).toBe(second())
    expect(first()).toBe(second())
    expect(first()).toBe(second())
  })

  it('returns different sequences for different seeds', () => {
    const first = createRandom(1)
    const second = createRandom(2)

    expect(first()).not.toBe(second())
  })
})

describe('randomInt', () => {
  it('stays inside the inclusive range', () => {
    const random = createRandom(99)
    const values = Array.from({ length: 300 }, () => randomInt(random, 3, 6))

    values.forEach((value) => {
      expect(Number.isInteger(value)).toBe(true)
      expect(value).toBeGreaterThanOrEqual(3)
      expect(value).toBeLessThanOrEqual(6)
    })
  })

  it('returns the lowest value when the generator returns zero', () => {
    expect(randomInt(() => 0, 2, 8)).toBe(2)
  })
})

describe('pick', () => {
  it('returns an element of the list', () => {
    const random = createRandom(4)
    const list = ['a', 'b', 'c']

    expect(list).toContain(pick(random, list))
  })

  it('returns undefined for an empty list', () => {
    expect(pick(createRandom(1), [])).toBeUndefined()
  })
})

describe('shuffled', () => {
  it('yields every element exactly once', () => {
    const random = createRandom(2026)
    const list = [1, 2, 3, 4, 5]
    const result = [...shuffled(random, list)]

    expect(result).toHaveLength(list.length)
    expect([...result].sort()).toEqual([1, 2, 3, 4, 5])
  })

  it('produces the same order for the same seed', () => {
    const first = [...shuffled(createRandom(55), ['a', 'b', 'c', 'd', 'e'])]
    const second = [...shuffled(createRandom(55), ['a', 'b', 'c', 'd', 'e'])]

    expect(first).toEqual(second)
  })

  it('does not modify the source list', () => {
    const list = [1, 2, 3]
    const copy = [...shuffled(createRandom(3), list)]

    expect(copy).toHaveLength(3)
    expect(list).toEqual([1, 2, 3])
  })
})
