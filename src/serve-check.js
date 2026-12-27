/**
 * Classic script, loaded with a plain <script src> tag so that it still runs
 * when the page is opened straight from disk (file://), where the browser
 * blocks ES Modules for security reasons. Its only job is to explain that
 * situation instead of leaving the visitor with a button that does nothing.
 *
 * It is not part of the game: the game itself needs http and `npm start`.
 */

(function attachServeCheck (global) {
  'use strict'

  var NOTICE_ID = 'serve-notice'

  /**
   * Reveals the notice when the page runs from file:// instead of http.
   * @param {object} [loc] - Location like object, defaults to window.location.
   * @param {object} [doc] - Document like object, defaults to document.
   * @returns {boolean} True when the notice was shown.
   */
  function checkProtocol (loc, doc) {
    var place = loc || global.location
    var page = doc || global.document

    if (!place || !page || place.protocol !== 'file:') return false

    var notice = page.getElementById(NOTICE_ID)
    if (!notice) return false

    notice.classList.remove('is-hidden')
    return true
  }

  global.checkProtocol = checkProtocol

  if (typeof document === 'undefined') return

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { checkProtocol() })
  } else {
    checkProtocol()
  }
})(typeof window !== 'undefined' ? window : globalThis)
