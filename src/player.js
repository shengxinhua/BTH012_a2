/**
 * The player avatar: position, inventory, health and combat values.
 * @module player
 */

/**
 * Plain data holder for everything that belongs to the player.
 */
export class Player {
  /**
   * @param {object} [options] - Player options.
   * @param {string} [options.name] - Name shown in the HUD.
   * @param {number} [options.hp] - Starting health.
   * @param {number} [options.maxHp] - Maximum health, defaults to hp.
   * @param {number} [options.attack] - Damage of one player attack.
   * @param {number} [options.armor] - Damage removed from every incoming hit.
   * @param {number} [options.capacity] - How many items fit in the inventory.
   * @param {{row: number, col: number}} [options.position] - Starting position.
   */
  constructor ({
    name = 'Ash Walker',
    hp = 250,
    maxHp = hp,
    attack = 7,
    armor = 0,
    capacity = 5,
    position = { row: 0, col: 0 }
  } = {}) {
    this.name = name
    this.maxHp = Math.max(hp, maxHp)
    this.hp = hp
    this.attack = attack
    this.armor = armor
    this.capacity = capacity
    this.position = { ...position }
    /** @type {import('./item.js').Item[]} */
    this.inventory = []
    this.score = 0
    this.hasLight = false
    this.swordEquipped = false
  }

  /**
   * Tells if the player is still alive.
   * @returns {boolean} True while health is above zero.
   */
  get isAlive () {
    return this.hp > 0
  }

  /**
   * Tells if the inventory is full.
   * @returns {boolean} True when no more items can be carried.
   */
  get isInventoryFull () {
    return this.inventory.length >= this.capacity
  }

  /**
   * Applies damage after armor reduction.
   * @param {number} amount - Raw damage.
   * @returns {number} Damage that was actually taken.
   */
  takeDamage (amount) {
    const raw = Math.max(0, amount - this.armor)
    const dealt = Math.min(raw, this.hp)
    this.hp -= dealt

    return dealt
  }

  /**
   * Applies direct health loss that ignores armor, used by the per-step trek
   * cost and other unavoidable attrition.
   * @param {number} amount - Raw health to remove.
   * @returns {number} Health that was actually removed.
   */
  bleed (amount) {
    const lost = Math.min(Math.max(0, amount), this.hp)
    this.hp -= lost

    return lost
  }

  /**
   * Restores health without going over the maximum.
   * @param {number} amount - Amount to heal.
   * @returns {number} Health that was actually restored.
   */
  heal (amount) {
    const healed = Math.max(0, Math.min(amount, this.maxHp - this.hp))
    this.hp += healed

    return healed
  }

  /**
   * Moves the player to a location.
   * @param {{row: number, col: number}} position - Target coordinates.
   * @returns {{row: number, col: number}} The new position.
   */
  moveTo (position) {
    this.position = { row: position.row, col: position.col }

    return this.position
  }

  /**
   * Adds an item when there is room left.
   * @param {import('./item.js').Item} item - Item to pick up.
   * @returns {boolean} True when the item was stored.
   */
  addItem (item) {
    if (this.isInventoryFull) {
      return false
    }

    this.inventory.push(item)

    return true
  }

  /**
   * Removes an item instance from the inventory.
   * @param {import('./item.js').Item} item - Item to remove.
   * @returns {boolean} True when the item was removed.
   */
  removeItem (item) {
    const index = this.inventory.indexOf(item)

    if (index === -1) {
      return false
    }

    this.inventory.splice(index, 1)

    return true
  }

  /**
   * Removes the first item that matches a name.
   * @param {string} name - Name of the item.
   * @returns {import('./item.js').Item|null} The removed item, if any.
   */
  removeItemByName (name) {
    const index = this.inventory.findIndex((item) => item.name === name)

    if (index === -1) {
      return null
    }

    return this.inventory.splice(index, 1)[0]
  }

  /**
   * Checks the inventory for an item name.
   * @param {string} name - Name of the item.
   * @returns {boolean} True when the player carries that item.
   */
  hasItem (name) {
    return this.inventory.some((item) => item.name === name)
  }
}
