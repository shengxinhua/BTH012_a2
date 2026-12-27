/**
 * Hazards the player can meet inside a location.
 * @module hazard
 */

/**
 * A generic hazard. When applied it hurts the player and is normally removed
 * from the location afterwards.
 */
export class Hazard {
  /**
   * @param {object} [options] - Hazard options.
   * @param {string} [options.name] - Display name.
   * @param {string} [options.description] - Short description.
   * @param {number} [options.damage] - Damage applied to the player.
   * @param {string} [options.icon] - Single character icon.
   * @param {string} [options.kind] - Kind of hazard, for example 'trap'.
   * @param {boolean} [options.oneShot] - True when the hazard disappears after use.
   */
  constructor ({
    name = 'Spike Trap',
    description = 'the floor is covered with rusted spikes.',
    damage = 10,
    icon = '☠',
    kind = 'trap',
    oneShot = true,
    concealed = false
  } = {}) {
    this.name = name
    this.description = description
    this.damage = damage
    this.icon = icon
    this.kind = kind
    this.oneShot = oneShot
    this.triggered = false
    this.concealed = concealed
  }

  /**
   * A one shot hazard disappears after it fired, a repeating hazard stays.
   * @returns {boolean} True when the hazard can still hurt the player.
   */
  get isAlive () {
    return this.oneShot ? !this.triggered : true
  }

  /**
   * Applies the hazard to the player.
   * @param {import('./player.js').Player} player - Player that entered the tile.
   * @returns {{damage: number, message: string}} Damage dealt and log message.
   */
  apply (player) {
    this.triggered = true
    const damage = player.takeDamage(this.damage)

    return {
      damage,
      message: `${this.name}: ${this.description} You lose ${damage} health.`
    }
  }
}

/**
 * A living monster. It keeps attacking the player until it is killed.
 */
export class Monster extends Hazard {
  /**
   * @param {object} [options] - Monster options.
   * @param {string} [options.name] - Display name.
   * @param {string} [options.description] - Short description.
   * @param {number} [options.damage] - Damage of one monster attack.
   * @param {number} [options.hp] - Hit points of the monster.
   * @param {number} [options.points] - Score gained when the monster dies.
   * @param {string} [options.icon] - Single character icon.
   */
  constructor ({
    name = 'Ash Goblin',
    description = 'it drags a rusty knife through the shadows.',
    damage = 8,
    hp = 3,
    points = 5,
    icon = '👹',
    concealed = false
  } = {}) {
    super({ name, description, damage, icon, kind: 'monster', oneShot: false, concealed })
    this.maxHp = hp
    this.hp = hp
    this.points = points
  }

  /**
   * A monster stays alive until its hit points reach zero.
   * @returns {boolean} True while the monster can still fight.
   */
  get isAlive () {
    return this.hp > 0
  }

  /**
   * Attacks the player.
   * @param {import('./player.js').Player} player - Attacked player.
   * @returns {{damage: number, message: string}} Damage dealt and log message.
   */
  apply (player) {
    const damage = player.takeDamage(this.damage)

    return {
      damage,
      message: `The ${this.name} lunges at you, you lose ${damage} health.`
    }
  }

  /**
   * Lets the player hit the monster.
   * @param {number} power - Damage of the player attack.
   * @returns {{killed: boolean, hp: number}} Result of the attack.
   */
  hit (power) {
    this.hp = Math.max(0, this.hp - power)

    return { killed: !this.isAlive, hp: this.hp }
  }
}

/**
 * Creates the boss monster that guards the ember shard.
 * @returns {Monster} A stronger monster.
 */
export function createEmberWarden () {
  return new Monster({
    name: 'Ember Warden',
    description: 'a guard of molten stone and old iron, dark fire in its eyes.',
    damage: 18,
    hp: 20,
    points: 30,
    icon: '🐲'
  })
}

/**
 * Creates a common dungeon monster.
 * @returns {Monster} A regular monster.
 */
export function createGoblin () {
  return new Monster({
    name: 'Ash Goblin',
    damage: 10,
    hp: 8,
    points: 10,
    icon: '👹'
  })
}

/**
 * Creates a spike trap.
 * @returns {Hazard} A trap hazard.
 */
export function createSpikeTrap () {
  return new Hazard({
    name: 'Spike Trap',
    description: 'the floor drops away and spikes rush up.',
    damage: 17,
    icon: '☠',
    kind: 'trap'
  })
}

/**
 * Creates a swamp hazard that keeps hurting every time it is entered.
 * @returns {Hazard} A swamp hazard.
 */
export function createEmberSwamp () {
  return new Hazard({
    name: 'Boiling Swamp',
    description: 'the mud bubbles and burns through your boots.',
    damage: 10,
    icon: '🌋',
    kind: 'swamp',
    oneShot: false
  })
}
