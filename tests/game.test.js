import { describe, it, expect, vi } from 'vitest'
import { GAME_STATE, Game, RITUAL_BACKLASH, RITUAL_POINTS, SHARD_NAME, STEP_COST } from '../src/game.js'
import { World } from '../src/world.js'
import { Location, LOCATION_TYPE } from '../src/location.js'
import { Player } from '../src/player.js'
import { createHealingPotion, createEmberShard, createTorch, Item } from '../src/item.js'
import { Hazard, Monster, createEmberSwamp } from '../src/hazard.js'
import { RUNE_DEFINITIONS, createRuneAltar } from '../src/altar.js'

/**
 * Builds a 5x5 test world with no random content: every tile is a floor and
 * the exit sits at (3, 3).
 */
function createTestWorld () {
  const world = new World({ size: 5, seed: 1 })
  world.grid = []

  for (let row = 0; row < 5; row += 1) {
    const cells = []
    for (let col = 0; col < 5; col += 1) {
      cells.push(new Location({ row, col, description: `Room ${row}-${col}` }))
    }
    world.grid.push(cells)
  }

  world.start = { row: 1, col: 1 }
  world.exit = { row: 3, col: 3 }
  const exit = world.getLocation(3, 3)
  exit.type = LOCATION_TYPE.EXIT

  return world
}

/**
 * Creates a game that is already running on the test world.
 */
function createRunningGame (player = new Player()) {
  const world = createTestWorld()
  const game = new Game({ world, player })
  game.start()
  return game
}

/** Places the three rune altars on known cells of the open test world. */
function addRitual (game, order = ['Moon', 'Ash', 'Flame']) {
  const positions = {
    Moon: { row: 1, col: 2 },
    Ash: { row: 2, col: 1 },
    Flame: { row: 2, col: 2 }
  }

  order.forEach((sealName, index) => {
    const definition = RUNE_DEFINITIONS.find((entry) => entry.sealName === sealName)
    const altar = createRuneAltar({ ...definition, order: index })
    const spot = positions[sealName]
    game.world.getLocation(spot.row, spot.col).setAltar(altar)
    game.world.altars.push(altar)
    game.world.riteOrder.push(sealName)
  })

  game.world.riteStep = 0

  return { positions, altars: game.world.altars }
}

describe('Game', () => {
  it('starts in the welcome state', () => {
    const game = new Game({ seed: 3 })

    expect(game.state).toBe(GAME_STATE.WELCOME)
    expect(game.turn).toBe(0)
    expect(game.messages).toEqual([])
    expect(game.objective).toContain(SHARD_NAME)
  })

  it('does not allow moving before the game starts', () => {
    const game = new Game({ seed: 3 })
    const result = game.move('south')

    expect(result.ok).toBe(false)
    expect(game.player.position).toEqual({ row: 0, col: 0 })
  })

  it('generates a world on start and puts the player on the start tile', () => {
    const game = new Game({ seed: 2026 })
    game.start()

    expect(game.state).toBe(GAME_STATE.PLAYING)
    expect(game.world.grid).toHaveLength(13)
    expect(game.player.position).toEqual(game.world.start)
    expect(game.messages.length).toBeGreaterThan(0)
    expect(game.messages.join(' ')).toContain('Inscription')
  })

  it('reveals the entry area, all altars and the exit at the start', () => {
    const game = new Game({ seed: 2026 })
    game.start()
    const cells = game.world.grid.flat()

    expect(game.world.getLocation(1, 1).explored).toBe(true)
    expect(game.world.getLocation(game.world.exit.row, game.world.exit.col).explored).toBe(true)
    game.world.altars.forEach((altar) => {
      expect(cells.find((location) => location.altar === altar).explored).toBe(true)
    })
    expect(cells.some((location) => !location.explored)).toBe(true)
  })
})

describe('Game movement', () => {
  it('moves the player and counts the turn', () => {
    const game = createRunningGame()
    game.move('south')

    expect(game.player.position).toEqual({ row: 2, col: 1 })
    expect(game.turn).toBe(1)
  })

  it('refuses to walk into a wall', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 2).type = LOCATION_TYPE.WALL

    const result = game.move('east')

    expect(result.ok).toBe(false)
    expect(game.player.position).toEqual({ row: 1, col: 1 })
    expect(game.turn).toBe(0)
  })

  it('refuses to leave the map', () => {
    const game = createRunningGame()
    game.move('north')

    const result = game.move('north')

    expect(game.player.position).toEqual({ row: 0, col: 1 })
    expect(result.ok).toBe(false)
  })

  it('rejects an unknown direction', () => {
    const game = createRunningGame()

    expect(game.move('upwards').ok).toBe(false)
  })

  it('marks the visited tile', () => {
    const game = createRunningGame()
    game.move('south')

    expect(game.world.getLocation(2, 1).visited).toBe(true)
  })

  it('records a blocked step for the renderer', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 2).type = LOCATION_TYPE.WALL

    game.move('east')

    expect(game.lastEvent).toMatchObject({ type: 'move', ok: false, reason: 'wall' })
  })

  it('loses one health per accepted step, ignores armor, and keeps explored tiles', () => {
    const game = createRunningGame(new Player({ hp: 20, armor: 9 }))

    game.move('south')

    expect(game.player.hp).toBe(20 - STEP_COST)
    expect(game.turn).toBe(1)
    expect(game.lastEvent.hurt).toBe(false)
    expect(game.world.getLocation(2, 1).explored).toBe(true)
    expect(game.world.getLocation(2, 2).explored).toBe(true)
    expect(game.world.getLocation(2, 0).explored).toBe(true)

    game.move('north')

    expect(game.world.getLocation(2, 1).explored).toBe(true)
  })

  it('does not lose trek health when a step is blocked', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 2).type = LOCATION_TYPE.WALL

    game.move('east')

    expect(game.player.hp).toBe(250)
    expect(game.turn).toBe(0)
  })

  it('ends the run when the one-health trek cost reaches zero', () => {
    const game = createRunningGame(new Player({ hp: STEP_COST }))

    game.move('south')

    expect(game.player.hp).toBe(0)
    expect(game.state).toBe(GAME_STATE.LOST)
  })
})

describe('Game hazards', () => {
  it('applies a trap once and then removes it', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 2).addHazard(new Hazard({ damage: 12 }))

    game.move('east')

    expect(game.player.hp).toBe(237)
    expect(game.lastEvent.hurt).toBe(true)
    expect(game.world.getLocation(1, 2).hazards).toHaveLength(0)
  })

  it('keeps a monster on the tile and hurts the player', () => {
    const game = createRunningGame()
    const monster = new Monster({ damage: 9, hp: 3 })
    game.world.getLocation(1, 2).addHazard(monster)

    game.move('east')

    expect(game.player.hp).toBe(240)
    expect(game.lastEvent.hurt).toBe(true)
    expect(game.world.getLocation(1, 2).hazards).toContain(monster)
  })

  it('keeps hurting the player on a swamp tile', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 2).addHazard(createEmberSwamp())

    game.move('east')
    const afterFirst = game.player.hp
    game.move('west')
    game.move('east')

    expect(game.player.hp).toBeLessThan(afterFirst)
    expect(game.world.getLocation(1, 2).hazards).toHaveLength(1)
  })

  it('ends the game when the player dies', () => {
    const game = createRunningGame(new Player({ hp: 5 }))
    game.world.getLocation(1, 2).addHazard(new Hazard({ damage: 20 }))

    game.move('east')

    expect(game.player.isAlive).toBe(false)
    expect(game.state).toBe(GAME_STATE.LOST)
  })
})

describe('Game combat', () => {
  it('refuses to attack when no monster is present', () => {
    const game = createRunningGame()

    expect(game.attack().ok).toBe(false)
  })

  it('kills a monster, scores points and clears the tile', () => {
    const game = createRunningGame()
    const monster = new Monster({ hp: 3, points: 7 })
    game.world.getLocation(1, 1).addHazard(monster)

    const result = game.attack()

    expect(result.ok).toBe(true)
    expect(monster.isAlive).toBe(false)
    expect(game.player.score).toBe(7)
    expect(game.world.getLocation(1, 1).hazards).toHaveLength(0)
    expect(game.turn).toBe(1)
  })

  it('lets the monster strike back when it survives', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 1).addHazard(new Monster({ hp: 100, damage: 11 }))

    game.attack()

    expect(game.player.hp).toBe(239)
    expect(game.world.getLocation(1, 1).hazards).toHaveLength(1)
  })

  it('needs the Ember Sword before attacking an adjacent monster', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 2).addHazard(new Monster({ hp: 1 }))

    expect(game.attack().ok).toBe(false)
    expect(game.world.getLocation(1, 2).hazards).toHaveLength(1)
  })

  it('lets the equipped Ember Sword kill a monster in an adjacent tile', () => {
    const game = createRunningGame()
    const target = game.world.getLocation(1, 2)
    const monster = new Monster({ hp: 3, damage: 40, points: 9 })
    target.addHazard(monster)
    game.player.swordEquipped = true

    const result = game.attack()

    expect(result.ok).toBe(true)
    expect(monster.isAlive).toBe(false)
    expect(target.hazards).toHaveLength(0)
    expect(game.player.position).toEqual({ row: 1, col: 1 })
    expect(game.player.hp).toBe(250)
    expect(game.player.score).toBe(9)
    expect(game.lastEvent).toMatchObject({ type: 'attack', ok: true, killed: true, adjacent: true })
  })

  it('does not counterattack when an adjacent monster survives a sword cut', () => {
    const game = createRunningGame()
    const target = game.world.getLocation(1, 2)
    const monster = new Monster({ hp: 100, damage: 50 })
    target.addHazard(monster)
    game.player.swordEquipped = true

    game.attack()

    expect(game.player.hp).toBe(250)
    expect(monster.hp).toBe(100 - game.player.attack)
  })

  it('reports when a sword swing has no adjacent target', () => {
    const game = createRunningGame()
    game.player.swordEquipped = true

    const result = game.attack()

    expect(result.ok).toBe(false)
    expect(result.message).toContain('four adjacent')
  })
})

describe('Game items', () => {
  it('picks up items from the ground', () => {
    const game = createRunningGame()
    game.world.getLocation(1, 1).addItem(createHealingPotion())

    const result = game.pickUp()

    expect(result.ok).toBe(true)
    expect(game.player.inventory).toHaveLength(1)
    expect(game.world.getLocation(1, 1).items).toHaveLength(0)
    expect(game.turn).toBe(1)
  })

  it('reports an empty tile', () => {
    const game = createRunningGame()

    expect(game.pickUp().ok).toBe(false)
  })

  it('refuses to pick up when the bag is full', () => {
    const game = createRunningGame(new Player({ capacity: 0 }))
    game.world.getLocation(1, 1).addItem(new Item({ name: 'Pebble' }))

    expect(game.pickUp().ok).toBe(false)
  })

  it('uses an item from the inventory', () => {
    const game = createRunningGame(new Player({ hp: 40, maxHp: 100 }))
    game.player.addItem(createHealingPotion())

    const result = game.useItem(0)

    expect(result.ok).toBe(true)
    expect(game.player.hp).toBe(65)
    expect(game.player.inventory).toHaveLength(0)
  })

  it('reports a missing inventory slot', () => {
    const game = createRunningGame()

    expect(game.useItem(3).ok).toBe(false)
  })

  it('refuses to use a quest item', () => {
    const game = createRunningGame()
    game.player.addItem(createEmberShard())

    expect(game.useItem(0).ok).toBe(false)
  })
})

describe('Game Torch aiming', () => {
  it('enters aim mode without moving, spending a turn, or consuming the Torch', () => {
    const game = createRunningGame()
    game.player.addItem(createTorch())

    const result = game.useItem(0)

    expect(result.ok).toBe(true)
    expect(game.targetingTorch).toBe(true)
    expect(game.torchTarget).toEqual({ row: 1, col: 1 })
    expect(game.player.inventory).toHaveLength(1)
    expect(game.turn).toBe(0)
    expect(game.lastEvent).toMatchObject({ type: 'torch', ok: true, targeting: true })
  })

  it('moves the aiming mark with direction commands without moving the player', () => {
    const game = createRunningGame()
    game.player.addItem(createTorch())
    game.useItem(0)

    game.handleCommand({ type: 'move', direction: 'south' })
    game.handleCommand({ type: 'move', direction: 'east' })

    expect(game.torchTarget).toEqual({ row: 2, col: 2 })
    expect(game.player.position).toEqual({ row: 1, col: 1 })
    expect(game.player.hp).toBe(250)
    expect(game.turn).toBe(0)
  })

  it('confirms with Space, consumes one Torch and identifies a 13-tile diamond', () => {
    const game = createRunningGame()
    game.player.addItem(createTorch())
    game.useItem(0)
    const concealed = game.world.getLocation(2, 4)
    concealed.unmasked = false
    concealed.addItem(createHealingPotion())
    concealed.items[0].concealed = true
    game.handleCommand({ type: 'move', direction: 'south' })
    game.handleCommand({ type: 'move', direction: 'east' })

    const result = game.handleCommand({ type: 'attack' })

    expect(result.ok).toBe(true)
    expect(result.message).toContain('13 tiles')
    expect(game.player.inventory).toHaveLength(0)
    expect(game.player.hasLight).toBe(true)
    expect(game.turn).toBe(1)
    expect(game.targetingTorch).toBe(false)
    expect(game.torchTarget).toBeNull()
    expect(concealed.explored).toBe(true)
    expect(concealed.unmasked).toBe(true)
    expect(game.lastEvent).toMatchObject({ type: 'torch', ok: true, revealed: 13 })
  })

  it('cancels aiming without consuming the Torch or spending a turn', () => {
    const game = createRunningGame()
    game.player.addItem(createTorch())
    game.useItem(0)

    const result = game.handleCommand({ type: 'cancel' })

    expect(result.ok).toBe(true)
    expect(game.targetingTorch).toBe(false)
    expect(game.player.inventory).toHaveLength(1)
    expect(game.turn).toBe(0)
    expect(game.lastEvent).toMatchObject({ type: 'torch', ok: true, cancelled: true })
  })

  it('blocks unrelated commands until the aim is confirmed or cancelled', () => {
    const game = createRunningGame()
    game.player.addItem(createTorch())
    game.useItem(0)

    const result = game.handleCommand({ type: 'look' })

    expect(result.ok).toBe(false)
    expect(result.message).toContain('Escape')
    expect(game.targetingTorch).toBe(true)
  })
})

describe('Game end conditions', () => {
  it('wins when the player reaches the exit with the shard', () => {
    const game = createRunningGame()
    game.player.addItem(createEmberShard())
    game.player.moveTo({ row: 2, col: 3 })

    game.move('south')

    expect(game.state).toBe(GAME_STATE.WON)
    expect(game.messages.join(' ')).toContain(SHARD_NAME)
  })

  it('blocks the exit while the shard is missing', () => {
    const game = createRunningGame()
    game.player.moveTo({ row: 2, col: 3 })

    game.move('south')

    expect(game.state).toBe(GAME_STATE.PLAYING)
    expect(game.messages.join(' ')).toContain(SHARD_NAME)
  })

  it('logs a message when the game ends', () => {
    const game = createRunningGame()
    const end = vi.spyOn(game, 'end')

    game.player.hp = 0
    game.checkEnd()

    expect(end).toHaveBeenCalledWith(GAME_STATE.LOST)
    expect(game.state).toBe(GAME_STATE.LOST)
  })

  it('keeps the exit sealed when the seals are unfinished', () => {
    const game = createRunningGame()
    addRitual(game)
    game.player.addItem(createEmberShard())
    game.player.moveTo({ row: 3, col: 3 })

    game.checkEnd()

    expect(game.state).toBe(GAME_STATE.PLAYING)
    expect(game.messages.join(' ')).toContain('rune seals burn')
  })

  it('wins after the shard is carried and all seals wake in order', () => {
    const game = createRunningGame()
    const { positions, altars } = addRitual(game)
    game.player.addItem(createEmberShard())

    altars.forEach((altar) => {
      game.player.moveTo(positions[altar.sealName])
      expect(game.interact().ok).toBe(true)
    })

    expect(game.world.riteComplete).toBe(true)
    expect(game.player.score).toBe(3 * RITUAL_POINTS)
    game.player.moveTo({ row: 2, col: 3 })
    game.move('south')
    expect(game.state).toBe(GAME_STATE.WON)
  })
})

describe('Game rune ritual', () => {
  it('wakes an altar in order and scores points', () => {
    const game = createRunningGame()
    const { positions, altars } = addRitual(game)
    game.player.moveTo(positions.Moon)

    const result = game.interact()

    expect(result.ok).toBe(true)
    expect(altars[0].isLit).toBe(true)
    expect(game.world.riteStep).toBe(1)
    expect(game.player.score).toBe(RITUAL_POINTS)
    expect(game.turn).toBe(1)
    expect(game.lastEvent).toMatchObject({ type: 'altar', ok: true })
  })

  it('resets every seal after a wrong order and tells the order again', () => {
    const game = createRunningGame()
    const { positions, altars } = addRitual(game)
    const healthBefore = game.player.hp
    game.player.moveTo(positions.Moon)
    game.interact()
    game.player.moveTo(positions.Flame)

    const result = game.interact()

    expect(result.ok).toBe(false)
    expect(result.message).toContain('Moon → Ash → Flame')
    expect(result.message).toContain(`${RITUAL_BACKLASH} damage`)
    expect(game.player.hp).toBe(healthBefore - RITUAL_BACKLASH)
    expect(game.world.riteStep).toBe(0)
    expect(altars.every((altar) => !altar.isLit)).toBe(true)
    expect(game.lastEvent).toMatchObject({ type: 'altar', ok: false, rejected: true })
  })

  it('ends the run when a wrong altar backlash is lethal', () => {
    const game = createRunningGame(new Player({ hp: RITUAL_BACKLASH }))
    const { positions } = addRitual(game)
    game.player.moveTo(positions.Flame)

    const result = game.interact()

    expect(result.ok).toBe(false)
    expect(game.player.hp).toBe(0)
    expect(game.state).toBe(GAME_STATE.LOST)
    expect(game.world.riteStep).toBe(0)
  })

  it('refuses to wake the same altar twice without spending a turn', () => {
    const game = createRunningGame()
    const { positions } = addRitual(game)
    game.player.moveTo(positions.Moon)
    game.interact()

    const second = game.interact()

    expect(second.ok).toBe(false)
    expect(game.turn).toBe(1)
    expect(game.lastEvent.reason).toBe('already')
  })

  it('picks up an item instead of waking a seal when both share a tile', () => {
    const game = createRunningGame()
    const { positions, altars } = addRitual(game)
    game.world.getLocation(positions.Moon.row, positions.Moon.col).addItem(createHealingPotion())
    game.player.moveTo(positions.Moon)

    const result = game.interact()

    expect(result.ok).toBe(true)
    expect(game.player.inventory).toHaveLength(1)
    expect(altars[0].isLit).toBe(false)
  })

  it('reports an empty tile when there is nothing to interact with', () => {
    const game = createRunningGame()

    const result = game.interact()

    expect(result.ok).toBe(false)
    expect(game.lastEvent).toMatchObject({ type: 'interact', ok: false, reason: 'empty' })
  })
})

describe('Game commands', () => {
  it('dispatches every supported command', () => {
    const game = createRunningGame()

    expect(game.handleCommand({ type: 'move', direction: 'south' }).ok).toBe(true)
    expect(game.handleCommand({ type: 'look' }).ok).toBe(true)
    expect(game.handleCommand({ type: 'attack' }).ok).toBe(false)
    expect(game.handleCommand({ type: 'pickup' }).ok).toBe(false)
    expect(game.handleCommand({ type: 'interact' }).ok).toBe(false)
    expect(game.handleCommand({ type: 'use', index: 0 }).ok).toBe(false)
    expect(game.handleCommand({ type: 'cancel' }).ok).toBe(false)
    expect(game.handleCommand({ type: 'unknown' }).ok).toBe(false)
  })

  it('describes the current location', () => {
    const game = createRunningGame()

    expect(game.look().message).toContain('Room 1-1')
  })

  it('restarts the run with a fresh state', () => {
    const game = createRunningGame()
    game.move('south')

    game.handleCommand({ type: 'restart' })

    expect(game.state).toBe(GAME_STATE.PLAYING)
    expect(game.turn).toBe(0)
    expect(game.player.position).toEqual(game.world.start)
    expect(game.player.hp).toBe(game.player.maxHp)
  })

  it('keeps the same seed when no seed is given', () => {
    const game = createRunningGame()
    const before = game.seed

    game.restart()

    expect(game.seed).toBe(before)
  })

  it('builds a different map when a new seed is given', () => {
    const game = createRunningGame()
    const oldSeed = game.seed
    const before = game.world.grid.map((row) => row.map((cell) => cell.type).join('')).join('|')

    game.restart({ seed: oldSeed + 12345 })

    const after = game.world.grid.map((row) => row.map((cell) => cell.type).join('')).join('|')

    expect(game.seed).toBe(oldSeed + 12345)
    expect(game.state).toBe(GAME_STATE.PLAYING)
    expect(after).not.toBe(before)
  })
})


