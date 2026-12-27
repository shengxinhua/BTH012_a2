/**
 * Translates keyboard input into game commands.
 * @module controller
 */

import { toggleFullscreen } from './fullscreen.js'

/** Map of keyboard keys to game commands. */
export const KEY_COMMANDS = {
  ArrowUp: { type: 'move', direction: 'north' },
  ArrowDown: { type: 'move', direction: 'south' },
  ArrowLeft: { type: 'move', direction: 'west' },
  ArrowRight: { type: 'move', direction: 'east' },
  w: { type: 'move', direction: 'north' },
  s: { type: 'move', direction: 'south' },
  a: { type: 'move', direction: 'west' },
  d: { type: 'move', direction: 'east' },
  W: { type: 'move', direction: 'north' },
  S: { type: 'move', direction: 'south' },
  A: { type: 'move', direction: 'west' },
  D: { type: 'move', direction: 'east' },
  ' ': { type: 'attack' },
  Enter: { type: 'attack' },
  e: { type: 'interact' },
  E: { type: 'interact' },
  l: { type: 'look' },
  L: { type: 'look' },
  1: { type: 'use', index: 0 },
  2: { type: 'use', index: 1 },
  3: { type: 'use', index: 2 },
  4: { type: 'use', index: 3 },
  5: { type: 'use', index: 4 },
  f: { type: 'fullscreen' },
  F: { type: 'fullscreen' },
  Escape: { type: 'cancel' }
}

/**
 * Wires keyboard events to the game and re-renders after every command.
 */
export class Controller {
  /**
   * @param {object} options - Controller options.
   * @param {import('./game.js').Game} options.game - Game to drive.
   * @param {import('./renderer.js').Renderer} options.renderer - Renderer to update.
   * @param {EventTarget|null} [options.target] - Element that emits key events.
   * @param {HTMLElement|null} [options.element] - Element used for fullscreen.
   */
  constructor ({ game, renderer, target = null, element = null } = {}) {
    this.game = game
    this.renderer = renderer
    this.target = target
    this.element = element
    this.boundHandler = (event) => this.handleKeyDown(event)
  }

  /**
   * Maps a keyboard key to a command.
   * @param {string} key - Value of KeyboardEvent.key.
   * @returns {{type: string, direction?: string, index?: number}|null} The command.
   */
  static mapKey (key) {
    if (typeof key !== 'string') {
      return null
    }

    return KEY_COMMANDS[key] || null
  }

  /**
   * Handles one key press.
   * @param {KeyboardEvent} event - Key event from the browser.
   * @returns {{type: string, direction?: string, index?: number}|null} The executed command.
   */
  handleKeyDown (event) {
    const command = Controller.mapKey(event && event.key)

    if (!command) {
      return null
    }

    if (typeof event.preventDefault === 'function') {
      event.preventDefault()
    }

    if (command.type === 'fullscreen') {
      toggleFullscreen(this.element)
      return command
    }

    this.game.handleCommand(command)
    this.renderer.render(this.game)

    return command
  }

  /**
   * Starts listening for key presses.
   * @returns {Controller} The controller itself, for chaining.
   */
  bind () {
    if (this.target && typeof this.target.addEventListener === 'function') {
      this.target.addEventListener('keydown', this.boundHandler)
    }

    return this
  }

  /**
   * Stops listening for key presses.
   * @returns {Controller} The controller itself, for chaining.
   */
  unbind () {
    if (this.target && typeof this.target.removeEventListener === 'function') {
      this.target.removeEventListener('keydown', this.boundHandler)
    }

    return this
  }
}
