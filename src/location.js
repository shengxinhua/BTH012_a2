/**
 * A single tile of the dungeon map.
 * @module location
 */

/** Tile types understood by the renderer. */
export const LOCATION_TYPE = {
  FLOOR: 'floor',
  WALL: 'wall',
  RUBBLE: 'rubble',
  EXIT: 'exit',
  TREASURE: 'treasure',
  ALTAR: 'altar'
}

/**
 * One location of the world grid. A location may hold items, hazards and a
 * description, and knows whether the player is allowed to stand on it.
 */
export class Location {
  /**
   * @param {object} [options] - Location options.
   * @param {number} [options.row] - Row index inside the world grid.
   * @param {number} [options.col] - Column index inside the world grid.
   * @param {string} [options.type] - One of LOCATION_TYPE.
   * @param {string} [options.description] - Flavour text shown to the player.
   */
  constructor ({ row = 0, col = 0, type = LOCATION_TYPE.FLOOR, description = '' } = {}) {
    this.row = row
    this.col = col
    this.type = type
    this.description = description
    /** @type {import('./item.js').Item[]} */
    this.items = []
    /** @type {import('./hazard.js').Hazard[]} */
    this.hazards = []
    /** @type {import('./altar.js').RuneAltar|null} */
    this.altar = null
    this.visited = false
    this.explored = false
    this.unmasked = false
  }

  /**
   * Tells if the player can walk onto this location.
   * @returns {boolean} False for walls and collapsed rubble.
   */
  get isWalkable () {
    return this.type !== LOCATION_TYPE.WALL && this.type !== LOCATION_TYPE.RUBBLE
  }

  /**
   * Tells if the location still contains at least one item.
   * @returns {boolean} True when an item is lying here.
   */
  get hasItems () {
    return this.items.length > 0
  }

  /**
   * Tells if the location contains at least one hazard that can still hurt.
   * @returns {boolean} True when a living hazard is present.
   */
  get hasHazards () {
    return this.hazards.some((hazard) => hazard.isAlive)
  }

  /**
   * Tells if this location holds a rune altar.
   * @returns {boolean} True when an altar is built here.
   */
  get hasAltar () {
    return this.altar !== null
  }

  /**
   * Places a rune altar on the location.
   * @param {import('./altar.js').RuneAltar} altar - Altar to place.
   * @returns {Location} The location itself, for chaining.
   */
  setAltar (altar) {
    this.altar = altar
    this.type = LOCATION_TYPE.ALTAR

    return this
  }

  /**
   * Adds an item to the ground.
   * @param {import('./item.js').Item} item - Item to drop.
   * @returns {Location} The location itself, for chaining.
   */
  addItem (item) {
    this.items.push(item)

    return this
  }

  /**
   * Removes an item from the ground.
   * @param {import('./item.js').Item} item - Item to remove.
   * @returns {boolean} True when the item was found and removed.
   */
  removeItem (item) {
    const index = this.items.indexOf(item)

    if (index === -1) {
      return false
    }

    this.items.splice(index, 1)

    return true
  }

  /**
   * Adds a hazard to the location.
   * @param {import('./hazard.js').Hazard} hazard - Hazard to add.
   * @returns {Location} The location itself, for chaining.
   */
  addHazard (hazard) {
    this.hazards.push(hazard)

    return this
  }

  /**
   * Removes a hazard from the location.
   * @param {import('./hazard.js').Hazard} hazard - Hazard to remove.
   * @returns {boolean} True when the hazard was found and removed.
   */
  removeHazard (hazard) {
    const index = this.hazards.indexOf(hazard)

    if (index === -1) {
      return false
    }

    this.hazards.splice(index, 1)

    return true
  }

  /**
   * Returns a readable description of everything on the location.
   * @returns {string} Description text.
   */
  describe () {
    const parts = [`(${this.row}, ${this.col})`, this.description || 'a quiet stretch of stone floor.']

    if (this.altar) {
      parts.push(this.altar.describe())
    }

    if (this.items.length > 0) {
      parts.push(`On the ground: ${this.items.map((item) => item.name).join(', ')}.`)
    }

    const living = this.hazards.filter((hazard) => hazard.isAlive)

    if (living.length > 0) {
      parts.push(`Danger: ${living.map((hazard) => hazard.name).join(', ')}.`)
    }

    return parts.join(' ')
  }
}
