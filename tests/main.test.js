import { describe, it, expect } from 'vitest'
import { readSeed, randomSeed } from '../src/main.js'

describe('readSeed', () => {
  it('reads a seed from a query string', () => {
    expect(readSeed('?seed=42')).toBe(42)
  })

  it('reads a seed from a location like object', () => {
    expect(readSeed({ search: '?seed=7&autostart=1' })).toBe(7)
  })

  it('returns null when the url has no seed', () => {
    expect(readSeed('')).toBe(null)
    expect(readSeed('?autostart=1')).toBe(null)
  })

  it('returns null when the seed is not an integer', () => {
    expect(readSeed('?seed=abc')).toBe(null)
    expect(readSeed('?seed=1.5')).toBe(1)
  })

  it('survives a missing source', () => {
    expect(readSeed(undefined)).toBe(null)
  })
})

describe('randomSeed', () => {
  it('stays inside the six digit range', () => {
    expect(randomSeed(() => 0)).toBe(0)
    expect(randomSeed(() => 0.9999999)).toBe(999999)
  })

  it('returns an integer', () => {
    expect(Number.isInteger(randomSeed())).toBe(true)
  })

  it('uses the injected random source', () => {
    expect(randomSeed(() => 0.5)).toBe(500000)
  })
})
