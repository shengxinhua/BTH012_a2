/**
 * The game controller: owns the state machine, the turn loop and the rules.
 * @module game
 */

import { World, DIRECTIONS } from './world.js'
import { Player } from './player.js'
import { Monster } from './hazard.js'

/** Possible states of the game state machine. */
export const GAME_STATE = {
  WELCOME: 'welcome',
  PLAYING: 'playing',
  WON: 'won',
  LOST: 'lost'
}

/** Name of the quest item that unlocks the exit. */
export const SHARD_NAME = 'Ember Shard'

/** Points awarded for waking one rune altar in the right order. */
export const RITUAL_POINTS = 8

/** Damage dealt when an altar is woken out of order. */
export const RITUAL_BACKLASH = 5

/** Health lost for every accepted tile of travel. */
export const STEP_COST = 1

/** How many log lines are kept in memory. */
const MAX_LOG_LINES = 14

/**
 * Runs a whole session of the dungeon game: start, turns and end.
 */
export class Game {
  /**
   * @param {object} [options] - Game options.
   * @param {number} [options.seed] - Seed for the world generator.
   * @param {World} [options.world] - Pre-built world, mostly for tests.
   * @param {Player} [options.player] - Pre-built player, mostly for tests.
   */
  constructor ({ seed = 2026, world = null, player = null } = {}) {
    this.seed = seed
    this.world = world || new World({ seed })
    this.player = player || new Player()
    this.state = GAME_STATE.WELCOME
    this.turn = 0
    this.messages = []
    this.objective = `Find the ${SHARD_NAME}, wake the three rune altars in the entry inscription's order, then reach the sealed door (✦).`
    this.lastEvent = { type: 'welcome', ok: true }
    this.targetingTorch = false
    this.torchTarget = null
    this.pendingTorch = null
  }

  /**
   * Starts a new run: generates the map and puts the player on the start tile.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  start () {
    if (this.world.grid.length === 0) {
      this.world.generate()
    }

    this.player.moveTo(this.world.start)
    this.state = GAME_STATE.PLAYING
    this.turn = 0
    this.messages = []
    this.lastEvent = { type: 'start', ok: true }
    this.targetingTorch = false
    this.torchTarget = null
    this.pendingTorch = null
    this.revealInitialArea()
    this.appendLog('You raise your torch and step into the Ember Vault, the door closes behind you.')
    this.appendLog(this.objective)

    if (this.world.inscription) {
      this.appendLog(this.world.inscription)
    }

    return this.result(null)
  }

  /**
   * Reveals the entry area plus every rune altar and the exit door, satisfying
   * the initial visibility rule while leaving the rest of the maze in fog.
   * @returns {Game} The game itself, for chaining.
   */
  revealInitialArea () {
    this.world.revealArea(this.player.position, { radius: 1 })

    const exit = this.world.getLocation(this.world.exit.row, this.world.exit.col)

    if (exit) {
      exit.explored = true
    }

    for (const altar of this.world.altars || []) {
      const location = this.world.grid.flat().find((cell) => cell.altar === altar)

      if (location) {
        location.explored = true
      }
    }

    return this
  }

  /**
   * Adds a line to the log and keeps the log short.
   * @param {string} message - Text to store.
   * @returns {string} The stored message.
   */
  appendLog (message) {
    this.messages.push(message)

    if (this.messages.length > MAX_LOG_LINES) {
      this.messages.shift()
    }

    return message
  }

  /**
   * Stores the event that the renderer uses for its small action animations.
   * @param {string} type - Event type.
   * @param {boolean} ok - Whether the action succeeded.
   * @param {object} [details] - Extra event data.
   * @returns {object} The stored event.
   */
  remember (type, ok, details = {}) {
    this.lastEvent = { type, ok, ...details }

    return this.lastEvent
  }

  /**
   * Builds the object every command returns.
   * @param {string|null} message - Message to log, or null.
   * @param {boolean} [ok] - Whether the command succeeded.
   * @returns {{ok: boolean, message: string, state: string}} Command result.
   */
  result (message, ok = true) {
    if (message) {
      this.appendLog(message)
    }

    return { ok, message: message || '', state: this.state }
  }

  /**
   * Reads the location the player is standing on.
   * @returns {import('./location.js').Location|null} Current location.
   */
  currentLocation () {
    return this.world.getLocation(this.player.position.row, this.player.position.col)
  }

  /**
   * Formats the altar order as a short readable phrase.
   * @returns {string} Order such as "Moon → Ash → Flame".
   */
  riteOrderText () {
    return this.world.riteOrder.length > 0
      ? this.world.riteOrder.join(' → ')
      : 'the entry inscription'
  }

  /**
   * Tells whether the player carries the shard and has woken every seal.
   * @returns {boolean} True when walking onto the exit wins the run.
   */
  isExitOpen () {
    return this.player.hasItem(SHARD_NAME) && this.world.riteComplete
  }

  /**
   * Moves the player one tile and resolves the new tile.
   * @param {string} direction - One of the keys of DIRECTIONS.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  move (direction) {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('move', false, { reason: 'inactive' })
      return this.result('The game has not started yet, press the start button first.', false)
    }

    if (this.targetingTorch) {
      return this.aimTorch(direction)
    }

    if (!DIRECTIONS[direction]) {
      this.remember('move', false, { reason: 'direction' })
      return this.result('That is not a direction you can walk in.', false)
    }

    const target = this.world.neighbor(this.player.position, direction)

    if (!target) {
      this.remember('move', false, { reason: 'edge', direction })
      return this.result('The vault ends here, there is nowhere left to go.', false)
    }

    if (!target.isWalkable) {
      this.remember('move', false, { reason: 'wall', direction })
      return this.result('A pile of collapsed stone blocks the way.', false)
    }

    this.player.moveTo(target)
    this.turn += 1
    target.visited = true
    target.unmasked = true
    this.world.revealArea(target, { radius: 1 })
    const trekLoss = this.player.bleed(STEP_COST)
    const healthAfterTrek = this.player.hp
    this.appendLog(`You move ${DIRECTIONS[direction].label} to (${target.row}, ${target.col}), losing ${trekLoss} health on the trek.`)

    if (this.player.isAlive) {
      this.resolveHazards(target)
    } else {
      this.end(GAME_STATE.LOST)
    }

    this.remember('move', true, {
      direction,
      hurt: this.player.hp < healthAfterTrek,
      trekLoss,
      to: { row: target.row, col: target.col }
    })
    this.checkEnd()

    return this.result(null)
  }

  /**
   * Applies every hazard standing on a location.
   * @param {import('./location.js').Location} location - Location to resolve.
   * @returns {string[]} Messages produced by the hazards.
   */
  resolveHazards (location) {
    const produced = []

    for (const hazard of [...location.hazards]) {
      if (!hazard.isAlive) {
        location.removeHazard(hazard)
        continue
      }

      const outcome = hazard.apply(this.player)
      produced.push(this.appendLog(outcome.message))

      if (hazard instanceof Monster) {
        continue
      }

      if (hazard.oneShot) {
        location.removeHazard(hazard)
      }
    }

    if (!this.player.isAlive) {
      this.end(GAME_STATE.LOST)
    }

    return produced
  }

  /**
   * Attacks a monster on the current tile, or — after equipping the Ember
   * Sword — a monster in one of the four orthogonally adjacent tiles.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  attack () {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('attack', false, { reason: 'inactive' })
      return this.result('The game has not started yet.', false)
    }

    if (this.targetingTorch) {
      return this.confirmTorch()
    }

    const current = this.currentLocation()
    let location = current
    let monster = current
      ? current.hazards.find((hazard) => hazard instanceof Monster && hazard.isAlive)
      : null
    let fromAdjacent = false

    if (!monster && this.player.swordEquipped) {
      for (const direction of Object.keys(DIRECTIONS)) {
        const neighbour = this.world.neighbor(this.player.position, direction)
        const candidate = neighbour
          ? neighbour.hazards.find((hazard) => hazard instanceof Monster && hazard.isAlive)
          : null

        if (neighbour && candidate) {
          location = neighbour
          monster = candidate
          fromAdjacent = true
          break
        }
      }
    }

    if (!location || !monster) {
      this.remember('attack', false, { reason: 'empty' })
      return this.result(this.player.swordEquipped
        ? 'There is no monster here or in the four adjacent tiles.'
        : 'There is nothing here to attack.', false)
    }

    const target = { row: location.row, col: location.col }
    const healthBefore = this.player.hp
    this.turn += 1
    const swing = monster.hit(this.player.attack)

    if (swing.killed) {
      location.removeHazard(monster)
      location.unmasked = true
      this.player.score += monster.points
      this.remember('attack', true, {
        killed: true,
        monsterName: monster.name,
        target,
        adjacent: fromAdjacent
      })
      this.appendLog(fromAdjacent
        ? `Your Ember Sword cuts down the ${monster.name} from an adjacent tile and scores ${monster.points} points.`
        : `You defeat the ${monster.name} and score ${monster.points} points.`)
    } else {
      this.remember('attack', true, { killed: false, target, adjacent: fromAdjacent })
      this.appendLog(`You hit the ${monster.name}, it has ${swing.hp} health left.`)

      if (!fromAdjacent) {
        const counter = monster.apply(this.player)
        this.appendLog(counter.message)
        this.lastEvent.hurt = this.player.hp < healthBefore
      }
    }

    this.checkEnd()

    return this.result(null)
  }

  /**
   * Enters Torch aiming mode. The item stays in the pack until Space confirms
   * a target; arrows or WASD move the target and Escape cancels.
   * @param {import('./item.js').Item} item - Torch being aimed.
   * @returns {{ok: boolean, message: string, state: string, targeting: boolean}} Outcome.
   */
  beginTorchTargeting (item) {
    if (this.state !== GAME_STATE.PLAYING) {
      return { ok: false, message: 'The game has not started yet.', state: this.state }
    }

    this.targetingTorch = true
    this.pendingTorch = item
    this.torchTarget = { row: this.player.position.row, col: this.player.position.col }

    return {
      ok: true,
      targeting: true,
      message: 'Torch aim: move with arrows or WASD, press Space to confirm, or Escape to cancel.',
      state: this.state
    }
  }

  /**
   * Moves the Torch aiming mark without moving the player or spending health.
   * @param {string} direction - One of the keys of DIRECTIONS.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  aimTorch (direction) {
    if (!this.targetingTorch || !this.torchTarget) {
      this.remember('aim', false, { reason: 'inactive' })
      return this.result('No Torch is being aimed.', false)
    }

    if (!DIRECTIONS[direction]) {
      this.remember('aim', false, { reason: 'direction' })
      return this.result('That is not a direction you can aim the Torch in.', false)
    }

    const max = this.world.size - 1
    this.torchTarget = {
      row: Math.min(max, Math.max(0, this.torchTarget.row + DIRECTIONS[direction].row)),
      col: Math.min(max, Math.max(0, this.torchTarget.col + DIRECTIONS[direction].col))
    }
    this.remember('aim', true, { direction, target: { ...this.torchTarget } })

    return this.result(null)
  }

  /**
   * Confirms the current Torch target, consuming the Torch and revealing the
   * target plus twelve neighbours in a Manhattan radius of two.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  confirmTorch () {
    if (!this.targetingTorch || !this.torchTarget) {
      this.remember('torch', false, { reason: 'inactive' })
      return this.result('No Torch is being aimed.', false)
    }

    const target = { ...this.torchTarget }
    const item = this.pendingTorch

    if (item && this.player.inventory.includes(item)) {
      this.player.removeItem(item)
    }

    this.player.hasLight = true
    this.turn += 1
    const revealed = this.world.revealArea(target, { radius: 2, shape: 'diamond', identify: true })
    this.targetingTorch = false
    this.pendingTorch = null
    this.torchTarget = null
    this.remember('torch', true, { target, revealed: revealed.length })

    return this.result(`The Torch reveals ${revealed.length} tiles around (${target.row}, ${target.col}).`)
  }

  /**
   * Cancels Torch aiming without consuming the item or spending a turn.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  cancelTorch () {
    if (!this.targetingTorch) {
      this.remember('cancel', false, { reason: 'inactive' })
      return this.result('No Torch is being aimed.', false)
    }

    this.targetingTorch = false
    this.pendingTorch = null
    this.torchTarget = null
    this.remember('torch', true, { cancelled: true })

    return this.result('You lower the Torch without lighting it.')
  }

  /**
   * Picks up every item lying on the current location.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  pickUp () {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('pickup', false, { reason: 'inactive' })
      return this.result('The game has not started yet.', false)
    }

    const location = this.currentLocation()

    if (!location || !location.hasItems) {
      this.remember('pickup', false, { reason: 'empty' })
      return this.result('There is nothing here to pick up.', false)
    }

    const picked = []

    for (const item of [...location.items]) {
      if (this.player.addItem(item)) {
        location.removeItem(item)
        picked.push(item.name)
      }
    }

    if (picked.length === 0) {
      this.remember('pickup', false, { reason: 'full' })
      return this.result('Your pack is full, use something first.', false)
    }

    this.turn += 1
    this.remember('pickup', true, { picked })

    return this.result(`You pick up: ${picked.join(', ')}.`)
  }

  /**
   * Picks up items when present, otherwise wakes the rune altar underfoot.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  interact () {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('interact', false, { reason: 'inactive' })
      return this.result('The game has not started yet.', false)
    }

    const location = this.currentLocation()

    if (location && location.hasItems) {
      return this.pickUp()
    }

    if (location && location.hasAltar) {
      return this.awakenAltar()
    }

    this.remember('interact', false, { reason: 'empty' })

    return this.result('There is nothing here to pick up or awaken.', false)
  }

  /**
   * Tries to wake the rune altar under the player in the inscribed order.
   * A wrong altar resets every seal and teaches the order through the log.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  awakenAltar () {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('altar', false, { reason: 'inactive' })
      return this.result('The game has not started yet.', false)
    }

    const altar = this.currentLocation()?.altar

    if (!altar) {
      this.remember('altar', false, { reason: 'empty' })
      return this.result('There is no rune altar on this tile.', false)
    }

    if (altar.lit) {
      this.remember('altar', false, { reason: 'already', altarId: altar.id })
      return this.result(`The ${altar.name} is already awake.`, false)
    }

    this.turn += 1
    const expected = this.world.altars[this.world.riteStep]

    if (altar !== expected) {
      this.world.resetRitual()
      const damage = this.player.takeDamage(RITUAL_BACKLASH)
      this.remember('altar', false, { rejected: true, altarId: altar.id, hurt: damage > 0 })
      this.checkEnd()

      return this.result(
        `The ${altar.name} rejects the order, deals ${damage} damage and darkens every rune. The entry orders: ${this.riteOrderText()}.`,
        false
      )
    }

    altar.wake()
    this.world.riteStep += 1
    this.player.score += RITUAL_POINTS
    const complete = this.world.riteComplete
    this.remember('altar', true, { altarId: altar.id, complete })

    const message = complete
      ? `The ${altar.sealName} seal locks into place. All ${this.world.altars.length} seals burn; the exit ward is broken.`
      : `The ${altar.sealName} seal locks into place. ${this.world.riteStep} of ${this.world.altars.length} seals awake.`

    return this.result(message)
  }

  /**
   * Uses one item of the inventory.
   * @param {number} index - Position of the item in the inventory.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  useItem (index) {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('use', false, { reason: 'inactive' })
      return this.result('The game has not started yet.', false)
    }

    if (this.targetingTorch) {
      this.remember('torch', false, { reason: 'aiming' })
      return this.result('Finish aiming the Torch, or press Escape to cancel.', false)
    }

    const item = this.player.inventory[index]

    if (!item) {
      this.remember('use', false, { reason: 'missing' })
      return this.result('There is no such item in your pack.', false)
    }

    const actionNames = item.actionNames

    if (actionNames.length === 0) {
      this.remember('use', false, { reason: 'passive', itemName: item.name })
      return this.result(`The ${item.name} cannot be used right now.`, false)
    }

    const outcome = item.use(actionNames[0], this.player, this)

    if (outcome.targeting) {
      this.remember('torch', true, { targeting: true })
      return this.result(outcome.message, true)
    }

    if (outcome.ok) {
      this.turn += 1
      this.remember('use', true, { itemName: item.name })
    } else {
      this.remember('use', false, { itemName: item.name })
    }

    this.checkEnd()

    return this.result(outcome.message, outcome.ok)
  }

  /**
   * Dispatches a command object, which is what the keyboard controller sends.
   * @param {{type: string, direction?: string, index?: number}} command - Command.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  handleCommand (command = {}) {
    if (this.targetingTorch && !['move', 'attack', 'cancel', 'restart'].includes(command.type)) {
      this.remember('torch', false, { reason: 'aiming' })
      return this.result('Move the aim with arrows or WASD, press Space to confirm, or Escape to cancel.', false)
    }

    switch (command.type) {
      case 'move':
        return this.move(command.direction)
      case 'attack':
        return this.attack()
      case 'pickup':
        return this.pickUp()
      case 'interact':
        return this.interact()
      case 'use':
        return this.useItem(command.index)
      case 'look':
        return this.look()
      case 'restart':
        return this.restart()
      case 'cancel':
        return this.cancelTorch()
      default:
        this.remember('unknown', false)
        return this.result('That action does nothing.', false)
    }
  }

  /**
   * Describes the current location and every hazard on it.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  look () {
    if (this.state !== GAME_STATE.PLAYING) {
      this.remember('look', false, { reason: 'inactive' })
      return this.result('The game has not started yet.', false)
    }

    const location = this.currentLocation()

    if (!location) {
      this.remember('look', false, { reason: 'empty' })
      return this.result('You stand in an empty void.', false)
    }

    this.remember('look', true)

    return this.result(location.describe())
  }

  /**
   * Resets the run and starts again. A new seed generates a new map, without
   * one the same seed is reused, which is what the tests rely on.
   * @param {object} [options] - Restart options.
   * @param {number|null} [options.seed] - Seed for the next map.
   * @returns {{ok: boolean, message: string, state: string}} Result of the command.
   */
  restart ({ seed = null } = {}) {
    if (Number.isInteger(seed)) {
      this.seed = seed
    }

    this.world = new World({ seed: this.seed })
    this.player = new Player({ name: this.player.name })
    this.state = GAME_STATE.WELCOME

    return this.start()
  }

  /**
   * Checks the win and lose conditions.
   * @returns {string} The resulting state.
   */
  checkEnd () {
    if (this.state !== GAME_STATE.PLAYING) {
      return this.state
    }

    if (!this.player.isAlive) {
      return this.end(GAME_STATE.LOST)
    }

    const { row, col } = this.player.position

    if (row !== this.world.exit.row || col !== this.world.exit.col) {
      return this.state
    }

    if (!this.player.hasItem(SHARD_NAME)) {
      this.appendLog(`The embers on the door flare once and fade, you need the ${SHARD_NAME} first.`)
      return this.state
    }

    if (!this.world.riteComplete) {
      this.appendLog(
        `The exit door stays sealed. ${this.world.riteStep} of ${this.world.altars.length} rune seals burn; read the entry inscription (${this.riteOrderText()}).`
      )
      return this.state
    }

    return this.end(GAME_STATE.WON)
  }

  /**
   * Ends the game with a given outcome.
   * @param {string} outcome - GAME_STATE.WON or GAME_STATE.LOST.
   * @returns {string} The new state.
   */
  end (outcome) {
    this.state = outcome

    if (outcome === GAME_STATE.WON) {
      this.appendLog(`You carry the ${SHARD_NAME} through the door and leave the vault in ${this.turn} turns.`)
    } else {
      this.appendLog(`You fall at (${this.player.position.row}, ${this.player.position.col}), the vault keeps you.`)
    }

    return this.state
  }
}
