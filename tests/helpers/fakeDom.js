/**
 * A very small fake DOM used by the renderer and controller tests.
 * The real DOM is a Web API that does not exist in Node, so it is mocked here
 * instead of being imported: the game only depends on a handful of methods.
 * @module tests/helpers/fakeDom
 */

import { vi } from 'vitest'

/** Minimal implementation of DOMTokenList. */
export class FakeClassList {
  /**
   * @param {FakeElement} element - Owning element.
   */
  constructor (element) {
    this.element = element
    this.tokens = new Set()
  }

  /**
   * Adds class names.
   * @param {...string} names - Class names to add.
   * @returns {void}
   */
  add (...names) {
    names.forEach((name) => this.tokens.add(name))
  }

  /**
   * Removes class names.
   * @param {...string} names - Class names to remove.
   * @returns {void}
   */
  remove (...names) {
    names.forEach((name) => this.tokens.delete(name))
  }

  /**
   * Checks for a class name.
   * @param {string} name - Class name.
   * @returns {boolean} True when the class is present.
   */
  contains (name) {
    return this.tokens.has(name)
  }

  /**
   * Toggles a class name, optionally forcing a state.
   * @param {string} name - Class name.
   * @param {boolean} [force] - Forced state.
   * @returns {boolean} The resulting state.
   */
  toggle (name, force) {
    if (force === true) {
      this.tokens.add(name)
      return true
    }

    if (force === false) {
      this.tokens.delete(name)
      return false
    }

    if (this.tokens.has(name)) {
      this.tokens.delete(name)
      return false
    }

    this.tokens.add(name)
    return true
  }

  /**
   * Lists the current classes.
   * @returns {string[]} Class names.
   */
  toArray () {
    return [...this.tokens]
  }
}

/** Minimal implementation of an element. */
export class FakeElement {
  /**
   * @param {string} tagName - Tag name.
   * @param {FakeDocument|null} [ownerDocument] - Document that owns the node.
   */
  constructor (tagName = 'div', ownerDocument = null) {
    this.tagName = tagName.toUpperCase()
    this.ownerDocument = ownerDocument
    this.children = []
    this.parentNode = null
    this.classList = new FakeClassList(this)
    this.dataset = {}
    this.attributes = {}
    this.textContent = ''
    this.id = ''
    this.listeners = new Map()
    this.requestFullscreen = vi.fn(() => Promise.resolve())
  }

  /**
   * Appends a child, flattening document fragments.
   * @param {FakeElement} child - Node to append.
   * @returns {FakeElement} The appended node.
   */
  appendChild (child) {
    if (child && child.isFragment) {
      child.children.forEach((nested) => this.appendChild(nested))
      child.children = []
      return this
    }

    this.children.push(child)

    if (child) {
      child.parentNode = this
    }

    return child
  }

  /**
   * Replaces every child.
   * @param {...FakeElement} nodes - New children.
   * @returns {void}
   */
  replaceChildren (...nodes) {
    this.children = []
    nodes.forEach((node) => this.appendChild(node))
  }

  /**
   * Sets an attribute.
   * @param {string} name - Attribute name.
   * @param {string} value - Attribute value.
   * @returns {void}
   */
  setAttribute (name, value) {
    this.attributes[name] = value
  }

  /**
   * Registers an event listener.
   * @param {string} type - Event type.
   * @param {Function} handler - Handler function.
   * @returns {void}
   */
  addEventListener (type, handler) {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, [])
    }

    this.listeners.get(type).push(handler)
  }

  /**
   * Removes an event listener.
   * @param {string} type - Event type.
   * @param {Function} handler - Handler function.
   * @returns {void}
   */
  removeEventListener (type, handler) {
    const handlers = this.listeners.get(type) || []
    this.listeners.set(type, handlers.filter((entry) => entry !== handler))
  }

  /**
   * Dispatches an event to every listener.
   * @param {string} type - Event type.
   * @param {object} [event] - Event object.
   * @returns {void}
   */
  dispatch (type, event = {}) {
    const handlers = this.listeners.get(type) || []
    handlers.forEach((handler) => handler(event))
  }

  /**
   * Returns the current children as an array.
   * @returns {FakeElement[]} Child nodes.
   */
  get childNodes () {
    return this.children
  }
}

/** Minimal implementation of a document. */
export class FakeDocument {
  /**
   * @param {string[]} [ids] - Ids that exist in the fake document.
   */
  constructor (ids = []) {
    this.elements = new Map()
    this.fullscreenElement = null
    this.exitFullscreen = vi.fn(() => {
      this.fullscreenElement = null
      return Promise.resolve()
    })

    ids.forEach((id) => {
      const element = new FakeElement('div', this)
      element.id = id
      this.elements.set(id, element)
    })
  }

  /**
   * Reads an element by id.
   * @param {string} id - Element id.
   * @returns {FakeElement|null} The element, or null.
   */
  getElementById (id) {
    return this.elements.get(id) || null
  }

  /**
   * Creates an element.
   * @param {string} tagName - Tag name.
   * @returns {FakeElement} New element.
   */
  createElement (tagName) {
    return new FakeElement(tagName, this)
  }

  /**
   * Creates a fragment node.
   * @returns {FakeElement} Fragment node.
   */
  createDocumentFragment () {
    const fragment = new FakeElement('#fragment', this)
    fragment.isFragment = true
    return fragment
  }
}

/**
 * Builds a fake document with the given element ids.
 * @param {string[]} ids - Ids to create.
 * @returns {FakeDocument} The fake document.
 */
export function createFakeDocument (ids = []) {
  return new FakeDocument(ids)
}
