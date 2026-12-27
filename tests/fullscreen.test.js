import { describe, it, expect } from 'vitest'
import { isFullscreen, toggleFullscreen } from '../src/fullscreen.js'
import { createFakeDocument } from './helpers/fakeDom.js'

describe('toggleFullscreen', () => {
  it('returns false without an element', () => {
    expect(toggleFullscreen(null)).toBe(false)
  })

  it('requests fullscreen when nothing is fullscreen yet', () => {
    const documentRef = createFakeDocument([])
    const element = documentRef.createElement('main')

    expect(toggleFullscreen(element)).toBe(true)
    expect(element.requestFullscreen).toHaveBeenCalledTimes(1)
    expect(documentRef.exitFullscreen).not.toHaveBeenCalled()
  })

  it('leaves fullscreen when the document is already fullscreen', () => {
    const documentRef = createFakeDocument([])
    const element = documentRef.createElement('main')
    documentRef.fullscreenElement = element

    expect(toggleFullscreen(element)).toBe(false)
    expect(documentRef.exitFullscreen).toHaveBeenCalledTimes(1)
  })

  it('accepts an explicit document', () => {
    const documentRef = createFakeDocument([])
    const element = documentRef.createElement('main')

    expect(toggleFullscreen(element, documentRef)).toBe(true)
  })

  it('returns false when the browser has no fullscreen API', () => {
    const documentRef = createFakeDocument([])
    const element = documentRef.createElement('main')
    delete element.requestFullscreen

    expect(toggleFullscreen(element)).toBe(false)
  })
})

describe('isFullscreen', () => {
  it('is true only for the element that owns the fullscreen slot', () => {
    const documentRef = createFakeDocument([])
    const element = documentRef.createElement('main')
    const other = documentRef.createElement('div')

    documentRef.fullscreenElement = element

    expect(isFullscreen(element)).toBe(true)
    expect(isFullscreen(other)).toBe(false)
    expect(isFullscreen(null)).toBe(false)
  })
})
