/**
 * The three rune altars that seal the exit of the vault.
 * @module altar
 */

/** Visual and textual definitions used to build a fresh ritual order. */
export const RUNE_DEFINITIONS = Object.freeze([
  Object.freeze({ id: 'moon', sealName: 'Moon', name: 'Moon Altar', icon: '☾' }),
  Object.freeze({ id: 'ash', sealName: 'Ash', name: 'Ash Altar', icon: '♨' }),
  Object.freeze({ id: 'flame', sealName: 'Flame', name: 'Flame Altar', icon: '✹' })
])

/**
 * One rune altar. An altar is either dark or awake, and the world records the
 * position of every altar in the ritual order.
 */
export class RuneAltar {
  /**
   * @param {object} [options] - Altar options.
   * @param {string} [options.id] - Stable identifier.
   * @param {string} [options.sealName] - Short name used in the inscription.
   * @param {string} [options.name] - Display name.
   * @param {string} [options.icon] - Single glyph used by the renderer.
   * @param {number} [options.order] - Zero based position in the ritual order.
   * @param {boolean} [options.lit] - Starting state.
   */
  constructor ({
    id = 'moon',
    sealName = 'Moon',
    name = `${sealName} Altar`,
    icon = '☾',
    order = 0,
    lit = false
  } = {}) {
    this.id = id
    this.sealName = sealName
    this.name = name
    this.icon = icon
    this.order = order
    this.lit = lit
  }

  /**
   * Tells whether this rune is already burning.
   * @returns {boolean} True when the altar is awake.
   */
  get isLit () {
    return this.lit
  }

  /**
   * Wakes the altar once.
   * @returns {boolean} True when the altar changed from dark to awake.
   */
  wake () {
    if (this.lit) {
      return false
    }

    this.lit = true

    return true
  }

  /**
   * Puts the altar back to sleep after a wrong activation order.
   * @returns {RuneAltar} The altar itself, for chaining.
   */
  reset () {
    this.lit = false

    return this
  }

  /**
   * Describes the state of the altar for the look command.
   * @returns {string} One readable sentence fragment.
   */
  describe () {
    return this.lit
      ? `the ${this.name} is awake, its ${this.sealName} rune humming softly.`
      : `the ${this.name} waits, its ${this.sealName} rune dark and cold.`
  }
}

/**
 * Builds one rune altar from a definition and an order index.
 * @param {object} [options] - RuneAltar constructor options.
 * @returns {RuneAltar} A fresh altar.
 */
export function createRuneAltar (options = {}) {
  return new RuneAltar(options)
}
