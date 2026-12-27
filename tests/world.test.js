import { describe, it, expect } from 'vitest'
import { DIRECTIONS, WORLD_SIZE, World, generateMap } from '../src/world.js'
import { LOCATION_TYPE } from '../src/location.js'
import { Monster } from '../src/hazard.js'
import { createRandom } from '../src/prng.js'

/** Collects every location of a grid into one flat array. */
function flatten (grid) {
  return grid.reduce((all, row) => all.concat(row), [])
}

describe('generateMap', () => {
  it('yields one row per size', () => {
    const rows = [...generateMap(createRandom(1), 5)]

    expect(rows).toHaveLength(5)
    rows.forEach((row) => expect(row).toHaveLength(5))
  })

  it('wraps the map with walls', () => {
    const grid = [...generateMap(createRandom(9), 7)]

    for (let index = 0; index < 7; index += 1) {
      expect(grid[0][index].type).toBe(LOCATION_TYPE.WALL)
      expect(grid[6][index].type).toBe(LOCATION_TYPE.WALL)
      expect(grid[index][0].type).toBe(LOCATION_TYPE.WALL)
      expect(grid[index][6].type).toBe(LOCATION_TYPE.WALL)
    }
  })

  it('carves a winding route from the entry to the exit', () => {
    const world = new World({ size: 9, seed: 3 })
    world.generate()

    expect(world.getLocation(1, 1).isWalkable).toBe(true)
    expect(world.reachableLocations()).toContain(world.getLocation(world.exit.row, world.exit.col))
  })

  it('is deterministic for the same seed', () => {
    const first = [...generateMap(createRandom(42), 9)].map((row) => row.map((cell) => cell.type))
    const second = [...generateMap(createRandom(42), 9)].map((row) => row.map((cell) => cell.type))

    expect(first).toEqual(second)
  })
})

describe('World', () => {
  it('defaults to a 13 by 13 vault', () => {
    const world = new World({ seed: 5 })

    expect(WORLD_SIZE).toBe(13)
    expect(world.size).toBe(13)
    expect(world.generate()).toHaveLength(13)
    world.grid.forEach((row) => expect(row).toHaveLength(13))
  })

  it('exposes its size, seed and borders', () => {
    const world = new World({ size: 9, seed: 5 })

    expect(world.size).toBe(9)
    expect(world.seed).toBe(5)
    expect(world.start).toEqual({ row: 1, col: 1 })
    expect(world.exit).toEqual({ row: 7, col: 7 })
  })

  it('generates a square grid of locations', () => {
    const world = new World({ size: 9, seed: 5 })
    const grid = world.generate()

    expect(grid).toHaveLength(9)
    grid.forEach((row) => {
      expect(row).toHaveLength(9)
      row.forEach((location) => expect(location).toBeInstanceOf(Object))
    })
  })

  it('marks the exit tile as an exit that can be entered', () => {
    const world = new World({ size: 9, seed: 5 })
    world.generate()

    const exit = world.getLocation(world.exit.row, world.exit.col)

    expect(exit.type).toBe(LOCATION_TYPE.EXIT)
    expect(exit.isWalkable).toBe(true)
  })

  it('generates the same world for the same seed', () => {
    const typesOf = (seed) => {
      const world = new World({ size: 9, seed })
      return flatten(world.generate()).map((location) => location.type)
    }

    expect(typesOf(1234)).toEqual(typesOf(1234))
    expect(typesOf(1234)).not.toEqual(typesOf(4321))
  })

  it('returns null outside of the grid', () => {
    const world = new World({ size: 5, seed: 1 })
    world.generate()

    expect(world.getLocation(-1, 0)).toBeNull()
    expect(world.getLocation(0, 99)).toBeNull()
  })

  it('finds neighbours in the four directions', () => {
    const world = new World({ size: 5, seed: 1 })
    world.generate()

    expect(world.neighbor({ row: 2, col: 2 }, 'north')).toBe(world.getLocation(1, 2))
    expect(world.neighbor({ row: 2, col: 2 }, 'south')).toBe(world.getLocation(3, 2))
    expect(world.neighbor({ row: 2, col: 2 }, 'west')).toBe(world.getLocation(2, 1))
    expect(world.neighbor({ row: 2, col: 2 }, 'east')).toBe(world.getLocation(2, 3))
    expect(world.neighbor({ row: 2, col: 2 }, 'nowhere')).toBeNull()
  })

  it('only lists walkable neighbours', () => {
    const world = new World({ size: 5, seed: 1 })
    world.generate()

    const neighbours = world.neighbors(world.start)
    const walkable = Object.values(neighbours).filter(Boolean)

    expect(Object.keys(neighbours)).toEqual(Object.keys(DIRECTIONS))
    expect(walkable.length).toBeGreaterThan(0)
    walkable.forEach((location) => {
      expect(location.isWalkable).toBe(true)
    })
    expect(neighbours.north).toBeNull()
  })

  it('excludes the start and the exit from the free locations', () => {
    const world = new World({ size: 9, seed: 8 })
    world.generate()

    const free = world.freeLocations()

    free.forEach((location) => {
      expect(location.type).toBe(LOCATION_TYPE.FLOOR)
      expect(`${location.row},${location.col}`).not.toBe('1,1')
      expect(`${location.row},${location.col}`).not.toBe('7,7')
    })
  })

  it('places exactly one ember shard', () => {
    const world = new World({ size: 9, seed: 11 })
    world.generate()

    const shards = flatten(world.grid)
      .flatMap((location) => location.items)
      .filter((item) => item.name === 'Ember Shard')

    expect(shards).toHaveLength(1)
  })

  it('places monsters and traps on the map', () => {
    const world = new World({ size: 9, seed: 11 })
    world.generate()

    const hazards = flatten(world.grid).flatMap((location) => location.hazards)

    expect(hazards.some((hazard) => hazard instanceof Monster)).toBe(true)
    expect(hazards.length).toBeGreaterThanOrEqual(6)
  })

  it('places at least one healing potion', () => {
    const world = new World({ size: 9, seed: 11 })
    world.generate()

    const items = flatten(world.grid).flatMap((location) => location.items)

    expect(items.some((item) => item.name === 'Healing Potion')).toBe(true)
    expect(items.length).toBeGreaterThanOrEqual(5)
  })

  it('places three reachable rune altars and records their order', () => {
    const world = new World({ size: 9, seed: 2026 })
    world.generate()
    const reachable = new Set(world.reachableLocations())

    expect(world.altars).toHaveLength(3)
    expect(new Set(world.riteOrder).size).toBe(3)
    expect(world.riteOrder).toEqual(world.altars.map((altar) => altar.sealName))
    world.altars.forEach((altar) => {
      const location = world.grid.flat().find((cell) => cell.altar === altar)

      expect(location.type).toBe(LOCATION_TYPE.ALTAR)
      expect(reachable.has(location)).toBe(true)
    })
  })

  it('writes the order into the entry inscription', () => {
    const world = new World({ size: 9, seed: 2026 })
    world.generate()
    const start = world.getLocation(world.start.row, world.start.col)

    world.riteOrder.forEach((sealName) => {
      expect(world.inscription).toContain(sealName)
      expect(start.description).toContain(sealName)
    })
    expect(world.inscription).toContain('Ember Shard')
  })

  it('makes every open tile reachable from the start', () => {
    const world = new World({ size: 9, seed: 31415 })
    world.generate()
    const reachable = new Set(world.reachableLocations())
    const open = flatten(world.grid).filter((location) => location.isWalkable)

    open.forEach((location) => expect(reachable.has(location)).toBe(true))
  })

  it('can reset the whole ritual', () => {
    const world = new World({ size: 9, seed: 2026 })
    world.generate()
    world.altars[0].wake()
    world.riteStep = 1

    expect(world.resetRitual()).toBe(world)
    expect(world.riteStep).toBe(0)
    expect(world.altars.every((altar) => !altar.isLit)).toBe(true)
  })

  it('builds layered terrain from walls, rubble and open corridors', () => {
    const world = new World({ size: 13, seed: 2026 })
    world.generate()
    const types = new Set(world.grid.flat().map((location) => location.type))
    const obstacles = world.grid.flat().filter((location) => !location.isWalkable)
    const reachable = world.reachableLocations()

    expect(types.has(LOCATION_TYPE.WALL)).toBe(true)
    expect(types.has(LOCATION_TYPE.RUBBLE)).toBe(true)
    expect(obstacles.filter((location) => location.type === LOCATION_TYPE.RUBBLE).length).toBeGreaterThan(0)
    expect(obstacles.length).toBeGreaterThan(75)
    expect(reachable.length).toBeGreaterThan(65)
    expect(reachable.length).toBeLessThan(100)
    expect(reachable.length / world.grid.flat().length).toBeLessThan(0.55)
  })

  it('places the Ember Warden beside the exit approach', () => {
    const world = new World({ size: 13, seed: 2026 })
    world.generate()
    const approach = Object.values(world.neighbors(world.exit))

    expect(approach.some((location) => location && location.hazards.some((hazard) => hazard.name === 'Ember Warden'))).toBe(true)
  })

  it('places two torches, more monsters and fewer traps', () => {
    const world = new World({ size: 13, seed: 2026 })
    world.generate()
    const items = flatten(world.grid).flatMap((location) => location.items)
    const hazards = flatten(world.grid).flatMap((location) => location.hazards)

    expect(items.filter((item) => item.name === 'Torch')).toHaveLength(2)
    expect(hazards.filter((hazard) => hazard.name === 'Ash Goblin')).toHaveLength(7)
    expect(hazards.filter((hazard) => hazard.name === 'Ember Warden')).toHaveLength(1)
    expect(hazards.filter((hazard) => hazard.name === 'Spike Trap')).toHaveLength(1)
    expect(hazards.filter((hazard) => hazard.name === 'Boiling Swamp')).toHaveLength(1)
  })

  it('reveals a 3 by 3 square around the explored point', () => {
    const world = new World({ size: 9, seed: 2 })
    world.generate()
    const revealed = world.revealArea({ row: 4, col: 4 }, { radius: 1 })

    expect(revealed).toHaveLength(9)
    expect(world.getLocation(4, 4).explored).toBe(true)
    expect(world.getLocation(3, 3).explored).toBe(true)
    expect(world.getLocation(5, 5).explored).toBe(true)
  })

  it('reveals thirteen diamond tiles for a Torch and identifies contents', () => {
    const world = new World({ size: 9, seed: 2 })
    world.generate()
    const target = world.getLocation(4, 4)
    target.unmasked = false

    const revealed = world.revealArea({ row: 4, col: 4 }, { radius: 2, shape: 'diamond', identify: true })

    expect(revealed).toHaveLength(13)
    expect(world.getLocation(2, 4).explored).toBe(true)
    expect(world.getLocation(4, 6).explored).toBe(true)
    expect(world.getLocation(2, 2).explored).toBe(false)
    expect(target.unmasked).toBe(true)
  })
})

