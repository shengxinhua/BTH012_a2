/**
 * The dungeon world: a two dimensional array of Location objects, a winding
 * seeded maze generator and the fog-of-war helpers used by the game.
 * @module world
 */

import { Location, LOCATION_TYPE } from './location.js'
import { createRandom, shuffled } from './prng.js'
import { RUNE_DEFINITIONS, createRuneAltar } from './altar.js'
import {
  createBoneShield,
  createEmberShard,
  createEmberSword,
  createHealingPotion,
  createTorch
} from './item.js'
import {
  createEmberSwamp,
  createEmberWarden,
  createGoblin,
  createSpikeTrap
} from './hazard.js'

/** Movement offsets for the four supported directions. */
export const DIRECTIONS = {
  north: { row: -1, col: 0, label: 'north' },
  south: { row: 1, col: 0, label: 'south' },
  west: { row: 0, col: -1, label: 'west' },
  east: { row: 0, col: 1, label: 'east' }
}

/** Default width and height of the playable vault. */
export const WORLD_SIZE = 13

/** Chance to carve an extra opening between two corridors, creating a loop. */
export const LOOP_CHANCE = 0.14

/** Share of sealed interior walls drawn as collapsed rubble obstacles. */
export const RUBBLE_CHANCE = 0.26

/** Small chance that an item is concealed behind a question mark. */
export const ITEM_CONCEAL_CHANCE = 0.14

/** Small chance that a monster is concealed behind a question mark. */
export const MONSTER_CONCEAL_CHANCE = 0.18

/** Flavour text used for plain floor tiles. */
const FLOOR_FLAVOUR = [
  'thin smoke still rises from the cracks.',
  'an old torch bracket is rusted to the wall.',
  'the air tastes of iron.',
  'loose gravel grinds under your boots.',
  'water drips somewhere far away.',
  'old mortar dust gathers in the corner.',
  'a worn groove curls through the flagstones.'
]

/**
 * Generator that yields the rows of a new winding dungeon map. A seeded maze
 * is carved across odd grid nodes, extra loops are opened, and every row is
 * yielded after the topology is ready so it remains deterministic per seed.
 * @param {() => number} random - Seeded random generator.
 * @param {number} [size] - Width and height of the map.
 * @yields {Location[]} One row of locations.
 */
export function * generateMap (random, size = WORLD_SIZE) {
  const cells = []

  for (let row = 0; row < size; row += 1) {
    const line = []

    for (let col = 0; col < size; col += 1) {
      line.push(new Location({
        row,
        col,
        type: LOCATION_TYPE.WALL,
        description: 'a collapsed stone wall, there is no way through.'
      }))
    }

    cells.push(line)
  }

  const lastNode = size % 2 === 0 ? size - 3 : size - 2
  const carve = (row, col) => {
    cells[row][col].type = LOCATION_TYPE.FLOOR
  }

  carve(1, 1)
  const stack = [[1, 1]]
  const visited = new Set(['1,1'])
  const steps = [[-2, 0], [2, 0], [0, -2], [0, 2]]

  while (stack.length > 0) {
    const [row, col] = stack[stack.length - 1]
    const options = steps
      .map(([dr, dc]) => [row + dr, col + dc])
      .filter(([nextRow, nextCol]) => {
        const inside = nextRow >= 1 && nextRow <= lastNode && nextCol >= 1 && nextCol <= lastNode
        return inside && !visited.has(`${nextRow},${nextCol}`)
      })

    if (options.length === 0) {
      stack.pop()
      continue
    }

    const [nextRow, nextCol] = options[Math.floor(random() * options.length)]
    visited.add(`${nextRow},${nextCol}`)
    carve((row + nextRow) / 2, (col + nextCol) / 2)
    carve(nextRow, nextCol)
    stack.push([nextRow, nextCol])
  }

  // Odd maps already carve the exit; even-sized test maps open it here and
  // let openDeadEnds() connect it to the maze.
  if (size % 2 === 0) {
    carve(size - 2, size - 2)
  }

  for (let row = 1; row < size - 1; row += 1) {
    for (let col = 1; col < size - 1; col += 1) {
      if (cells[row][col].type !== LOCATION_TYPE.WALL) {
        continue
      }

      const openNeighbours = steps.filter(([dr, dc]) => {
        const neighbour = cells[row + dr / 2]?.[col + dc / 2]
        return neighbour && neighbour.type === LOCATION_TYPE.FLOOR
      }).length

      if (openNeighbours >= 2 && random() < LOOP_CHANCE) {
        carve(row, col)
      }
    }
  }

  for (const line of cells) {
    for (const location of line) {
      if (location.type === LOCATION_TYPE.FLOOR) {
        location.description = FLOOR_FLAVOUR[Math.floor(random() * FLOOR_FLAVOUR.length)]
      }
    }

    yield line
  }
}

/**
 * The dungeon world. Owns the grid, terrain layers, visibility and placement.
 */
export class World {
  /**
   * @param {object} [options] - World options.
   * @param {number} [options.size] - Width and height of the map.
   * @param {number} [options.seed] - Seed of the pseudo random generator.
   * @param {() => number} [options.random] - Custom random generator.
   */
  constructor ({ size = WORLD_SIZE, seed = 1, random = null } = {}) {
    this.size = size
    this.seed = seed
    this.random = typeof random === 'function' ? random : createRandom(seed)
    /** @type {Location[][]} */
    this.grid = []
    this.start = { row: 1, col: 1 }
    this.exit = { row: size - 2, col: size - 2 }
    /** @type {import('./altar.js').RuneAltar[]} */
    this.altars = []
    /** @type {string[]} */
    this.riteOrder = []
    this.riteStep = 0
    this.inscription = ''
  }

  /**
   * Builds a brand new map, marks the exit and populates the rooms.
   * @returns {Location[][]} The generated grid.
   */
  generate () {
    this.grid = []
    this.altars = []
    this.riteOrder = []
    this.riteStep = 0
    this.inscription = ''

    for (const row of generateMap(this.random, this.size)) {
      this.grid.push(row)
    }

    this.openDeadEnds()
    this.scatterRubble()

    const exitLocation = this.getLocation(this.exit.row, this.exit.col)

    if (exitLocation) {
      exitLocation.type = LOCATION_TYPE.EXIT
      exitLocation.description = 'a stone door sealed by embers, light leaks through the seams.'
    }

    this.populate()
    this.writeInscription()

    return this.grid
  }

  /**
   * Opens one wall beside each unreachable floor tile so the whole room can be
   * explored. The maze generator already connects odd maps; this keeps custom
   * and even-sized maps safe.
   * @returns {World} The world itself, for chaining.
   */
  openDeadEnds () {
    const reachable = new Set(this.reachableLocations().map((location) => `${location.row},${location.col}`))

    for (const row of this.grid) {
      for (const location of row) {
        if (!location.isWalkable || reachable.has(`${location.row},${location.col}`)) {
          continue
        }

        const openings = Object.values(DIRECTIONS)
          .map((offset) => this.getLocation(location.row + offset.row, location.col + offset.col))
          .filter((neighbour) => neighbour && neighbour.type === LOCATION_TYPE.WALL && !this.isBorder(neighbour))

        const opening = openings[Math.floor(this.random() * openings.length)]

        if (opening) {
          opening.type = LOCATION_TYPE.FLOOR
          opening.description = FLOOR_FLAVOUR[Math.floor(this.random() * FLOOR_FLAVOUR.length)]
        }

        this.reachableLocations().forEach((cell) => reachable.add(`${cell.row},${cell.col}`))
      }
    }

    return this
  }

  /**
   * Turns part of the sealed interior walls into broken rubble obstacles.
   * @returns {World} The world itself, for chaining.
   */
  scatterRubble () {
    for (const row of this.grid) {
      for (const location of row) {
        if (location.type !== LOCATION_TYPE.WALL || this.isBorder(location)) {
          continue
        }

        if (this.random() < RUBBLE_CHANCE) {
          location.type = LOCATION_TYPE.RUBBLE
          location.description = 'a heap of broken slabs and rubble seals the passage.'
        }
      }
    }

    return this
  }

  /**
   * Marks a square or diamond-shaped area as explored. Explored tiles stay
   * visible for the rest of the run; `identify` also uncovers concealed items
   * and monsters in that area.
   * @param {{row: number, col: number}} center - Centre of the revealed area.
   * @param {object} [options] - Reveal options.
   * @param {number} [options.radius] - Radius in tiles.
   * @param {'square'|'diamond'} [options.shape] - Area shape.
   * @param {boolean} [options.identify] - Also unmask concealed contents.
   * @returns {Location[]} Locations touched by the reveal.
   */
  revealArea (center, { radius = 1, shape = 'square', identify = false } = {}) {
    const revealed = []

    for (let dr = -radius; dr <= radius; dr += 1) {
      for (let dc = -radius; dc <= radius; dc += 1) {
        const inShape = shape === 'diamond'
          ? Math.abs(dr) + Math.abs(dc) <= radius
          : Math.max(Math.abs(dr), Math.abs(dc)) <= radius

        if (!inShape) {
          continue
        }

        const location = this.getLocation(center.row + dr, center.col + dc)

        if (!location) {
          continue
        }

        location.explored = true

        if (identify) {
          location.unmasked = true
        }

        revealed.push(location)
      }
    }

    return revealed
  }

  /**
   * Checks whether a location belongs to the outer wall.
   * @param {Location} location - Location to inspect.
   * @returns {boolean} True for the border.
   */
  isBorder (location) {
    return location.row === 0 || location.col === 0 || location.row === this.size - 1 || location.col === this.size - 1
  }

  /**
   * Reads one location from the grid.
   * @param {number} row - Row index.
   * @param {number} col - Column index.
   * @returns {Location|null} The location, or null when outside the grid.
   */
  getLocation (row, col) {
    if (!this.grid[row]) {
      return null
    }

    return this.grid[row][col] || null
  }

  /**
   * Reads the location next to a position.
   * @param {{row: number, col: number}} position - Current position.
   * @param {string} direction - One of the keys of DIRECTIONS.
   * @returns {Location|null} Neighbour location, or null outside the map.
   */
  neighbor (position, direction) {
    const offset = DIRECTIONS[direction]

    if (!offset) {
      return null
    }

    return this.getLocation(position.row + offset.row, position.col + offset.col)
  }

  /**
   * Collects the walkable neighbours of a position.
   * @param {{row: number, col: number}} position - Current position.
   * @returns {Record<string, Location|null>} Locations by direction name.
   */
  neighbors (position) {
    const result = {}

    for (const direction of Object.keys(DIRECTIONS)) {
      const location = this.neighbor(position, direction)
      result[direction] = location && location.isWalkable ? location : null
    }

    return result
  }

  /**
   * Walks the map from the start and returns every reachable location.
   * @param {{row: number, col: number}} [position] - Start of the flood fill.
   * @returns {Location[]} Reachable locations in discovery order.
   */
  reachableLocations (position = this.start) {
    const first = this.getLocation(position.row, position.col)

    if (!first || !first.isWalkable) {
      return []
    }

    const seen = new Set([`${first.row},${first.col}`])
    const queue = [first]
    const result = []

    while (queue.length > 0) {
      const current = queue.shift()
      result.push(current)

      for (const neighbour of Object.values(this.neighbors(current))) {
        if (!neighbour) {
          continue
        }

        const key = `${neighbour.row},${neighbour.col}`

        if (!seen.has(key)) {
          seen.add(key)
          queue.push(neighbour)
        }
      }
    }

    return result
  }

  /**
   * Collects every reachable floor location that is neither start nor exit.
   * @returns {Location[]} Usable floor locations.
   */
  freeLocations () {
    return this.reachableLocations().filter((location) => {
      if (location.type !== LOCATION_TYPE.FLOOR) {
        return false
      }

      const isStart = location.row === this.start.row && location.col === this.start.col
      const isExit = location.row === this.exit.row && location.col === this.exit.col

      return !isStart && !isExit
    })
  }

  /**
   * Scatters items, monsters and hazards over reachable floor locations.
   * @returns {World} The world itself, for chaining.
   */
  populate () {
    const spots = [...shuffled(this.random, this.freeLocations())]
    this.altars = []
    this.riteOrder = []
    this.riteStep = 0

    const nextSpot = () => spots.shift() || null
    const concealItem = (item) => {
      item.concealed = this.random() < ITEM_CONCEAL_CHANCE
      return item
    }
    const concealMonster = (hazard) => {
      if (hazard.kind === 'monster') {
        hazard.concealed = this.random() < MONSTER_CONCEAL_CHANCE
      }
      return hazard
    }
    const placeItem = (spot, factory) => {
      if (spot) {
        spot.addItem(concealItem(factory()))
      }
    }
    const placeHazard = (spot, factory) => {
      if (spot) {
        spot.addHazard(concealMonster(factory()))
      }
    }

    const pickSpread = (count, anchors = []) => {
      const chosen = []

      while (chosen.length < count && spots.length > 0) {
        const fixed = [...anchors, ...chosen]
        let bestIndex = 0
        let bestDistance = -1

        spots.forEach((spot, index) => {
          const nearest = fixed.length === 0
            ? Infinity
            : Math.min(...fixed.map((anchor) => Math.abs(spot.row - anchor.row) + Math.abs(spot.col - anchor.col)))

          if (nearest > bestDistance) {
            bestDistance = nearest
            bestIndex = index
          }
        })

        chosen.push(spots.splice(bestIndex, 1)[0])
      }

      return chosen
    }

    const runes = [...shuffled(this.random, RUNE_DEFINITIONS)]
    const altarSpots = pickSpread(runes.length, [this.start, this.exit])

    altarSpots.forEach((spot, order) => {
      const definition = runes[order]
      const altar = createRuneAltar({ ...definition, order })
      spot.description = `a raised ${altar.name.toLowerCase()} is cut into the rock, its rune waits for the right word.`
      spot.setAltar(altar)
      this.altars.push(altar)
      this.riteOrder.push(altar.sealName)
    })

    const shardSpot = pickSpread(1, [this.start, this.exit, ...altarSpots])[0] || nextSpot()

    if (shardSpot) {
      shardSpot.type = LOCATION_TYPE.TREASURE
      shardSpot.description = 'an ember ring is drawn on the floor, a shard glows in the middle.'
      shardSpot.addItem(concealItem(createEmberShard()))
    }

    const guardCandidates = Object.values(this.neighbors(this.exit))
      .filter((neighbour) => neighbour && spots.includes(neighbour) && neighbour.type === LOCATION_TYPE.FLOOR)
    const guardedSpot = guardCandidates.length > 0
      ? guardCandidates[Math.floor(this.random() * guardCandidates.length)]
      : nextSpot()

    if (guardedSpot) {
      const guardIndex = spots.indexOf(guardedSpot)

      if (guardIndex !== -1) {
        spots.splice(guardIndex, 1)
      }

      placeHazard(guardedSpot, createEmberWarden)
    }

    for (const factory of [createHealingPotion, createHealingPotion, createTorch, createTorch, createEmberSword, createBoneShield]) {
      placeItem(nextSpot(), factory)
    }

    for (let index = 0; index < 7; index += 1) {
      placeHazard(nextSpot(), createGoblin)
    }

    for (const factory of [createSpikeTrap, createEmberSwamp]) {
      placeHazard(nextSpot(), factory)
    }

    return this
  }

  /**
   * Writes the ritual order into the entry stone so the player can read it.
   * @returns {string} The complete inscription text.
   */
  writeInscription () {
    const start = this.getLocation(this.start.row, this.start.col)

    if (!start || this.riteOrder.length === 0) {
      return ''
    }

    const [first, second, third] = this.riteOrder
    this.inscription = `Inscription: wake the ${first} altar, then the ${second} altar, then the ${third} altar; carry the Ember Shard through the opened door.`
    start.description = `an old inscription circles the entry stone: "Wake the ${first} altar, then the ${second} altar, then the ${third} altar; carry the shard through the opened door."`

    return this.inscription
  }

  /**
   * Tells whether every rune seal of this map is awake.
   * @returns {boolean} True when the ritual is complete or no altar exists.
   */
  get riteComplete () {
    return this.altars.length === 0 || this.riteStep >= this.altars.length
  }

  /**
   * Puts every altar back to sleep after a wrong order.
   * @returns {World} The world itself, for chaining.
   */
  resetRitual () {
    this.riteStep = 0
    this.altars.forEach((altar) => altar.reset())

    return this
  }
}
