/**
 * Fullscreen helpers built on the standard Fullscreen Web API.
 * @module fullscreen
 */

/**
 * Toggles fullscreen mode for one element.
 * @param {HTMLElement|null} element - Element that should become fullscreen.
 * @param {Document} [documentRef] - Document to fall back on.
 * @returns {boolean} True when fullscreen was requested, false when it was left.
 */
export function toggleFullscreen (element, documentRef = null) {
  if (!element) {
    return false
  }

  const owner = documentRef || element.ownerDocument

  if (!owner) {
    return false
  }

  const active = owner.fullscreenElement || owner.webkitFullscreenElement

  try {
    if (active) {
      if (typeof owner.exitFullscreen === 'function') {
        owner.exitFullscreen()
      }

      return false
    }

    if (typeof element.requestFullscreen === 'function') {
      const request = element.requestFullscreen()
      // Browsers may reject the request, for example outside of a user gesture.
      if (request && typeof request.catch === 'function') {
        request.catch(() => {})
      }

      return true
    }
  } catch {
    return false
  }

  return false
}

/**
 * Reports whether an element is currently displayed fullscreen.
 * @param {HTMLElement|null} element - Element to test.
 * @returns {boolean} True when the element owns the fullscreen slot.
 */
export function isFullscreen (element) {
  if (!element) {
    return false
  }

  const owner = element.ownerDocument

  if (!owner) {
    return false
  }

  return owner.fullscreenElement === element
}
