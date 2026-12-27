/**
 * Items the player can find, carry and use inside the dungeon.
 * @module item
 */

/**
 * An item with a name, a description and a map of actions.
 * Every action is an arrow function that receives (player, game, item) and
 * returns an outcome object shaped like { ok, message }.
 */
export class Item {
  /**
   * @param {object} [options] - Item options.
   * @param {string} [options.name] - Display name.
   * @param {string} [options.description] - Short description.
   * @param {string} [options.icon] - Single character icon used by the renderer.
   * @param {object} [options.actions] - Map of action names to arrow functions.
   * @param {number} [options.value] - Numeric value, used for sorting and tests.
   */
  constructor ({ name = 'Unknown item', description = '', icon = '?', actions = {}, value = 0, concealed = false } = {}) {
    this.name = name
    this.description = description
    this.icon = icon
    this.actions = { ...actions }
    this.value = value
    this.concealed = concealed
  }

  /**
   * Lists the action names that can be triggered on this item.
   * @returns {string[]} Action names.
   */
  get actionNames () {
    return Object.keys(this.actions)
  }

  /**
   * Checks if the item provides a given action.
   * @param {string} actionName - Name of the action.
   * @returns {boolean} True when the action exists and is callable.
   */
  hasAction (actionName) {
    return typeof this.actions[actionName] === 'function'
  }

  /**
   * Runs one action of the item.
   * @param {string} actionName - Name of the action to run.
   * @param {import('./player.js').Player} player - Player using the item.
   * @param {import('./game.js').Game} game - Running game instance.
   * @returns {{ok: boolean, message: string}} Outcome of the action.
   */
  use (actionName, player, game) {
    if (!this.hasAction(actionName)) {
      return { ok: false, message: `The ${this.name} has no "${actionName}" action.` }
    }

    return this.actions[actionName](player, game, this)
  }

  /**
   * Builds a one line description of the item.
   * @returns {string} Description text.
   */
  describe () {
    return `${this.name} — ${this.description}`
  }
}

/**
 * Creates a healing potion that restores 25 health.
 * @returns {Item} A potion item.
 */
export function createHealingPotion () {
  return new Item({
    name: 'Healing Potion',
    icon: '🧪',
    value: 3,
    description: 'restores 25 health, then the bottle is empty.',
    actions: {
      drink: (player) => {
        if (player.hp >= player.maxHp) {
          return { ok: false, message: 'Your health is already full, keep the potion for later.' }
        }

        const healed = player.heal(25)
        player.removeItemByName('Healing Potion')

        return { ok: true, message: `You drink the potion and recover ${healed} health.` }
      }
    }
  })
}

/**
 * Creates an ember sword that raises attack and enables adjacent swings.
 * @returns {Item} A weapon item.
 */
export function createEmberSword () {
  return new Item({
    name: 'Ember Sword',
    icon: '🗡️',
    value: 4,
    description: 'raises attack by 4 and lets you strike monsters in the four adjacent tiles.',
    actions: {
      equip: (player) => {
        player.attack += 4
        player.swordEquipped = true
        player.removeItemByName('Ember Sword')

        return { ok: true, message: `You equip the Ember Sword, attack is now ${player.attack} and it can cut adjacent monsters.` }
      }
    }
  })
}

/**
 * Creates a bone shield that raises armor.
 * @returns {Item} An armor item.
 */
export function createBoneShield () {
  return new Item({
    name: 'Bone Shield',
    icon: '🛡️',
    value: 3,
    description: 'a round shield cut from a giant shoulder blade, raises armor by 3.',
    actions: {
      equip: (player) => {
        player.armor += 3
        player.removeItemByName('Bone Shield')

        return { ok: true, message: `You raise the Bone Shield, armor is now ${player.armor}.` }
      }
    }
  })
}

/**
 * Creates a torch that lights up the whole dungeon.
 * @returns {Item} A light source item.
 */
export function createTorch () {
  return new Item({
    name: 'Torch',
    icon: '🔥',
    value: 2,
    description: 'choose a tile and illuminate it with the 12 surrounding cells.',
    actions: {
      light: (player, game, item) => {
        if (!game || typeof game.beginTorchTargeting !== 'function') {
          return { ok: false, message: 'The Torch needs a map target before it can be lit.' }
        }

        return game.beginTorchTargeting(item)
      }
    }
  })
}

/**
 * Creates the quest item that unlocks the dungeon exit.
 * @returns {Item} The ember shard.
 */
export function createEmberShard () {
  return new Item({
    name: 'Ember Shard',
    icon: '💎',
    value: 9,
    description: 'the key that unseals the exit door, still warm in your hand.',
    actions: {}
  })
}
