import { describe, it, expect } from 'vitest'
import { Location, LOCATION_TYPE } from '../src/location.js'
import { Item } from '../src/item.js'
import { Hazard, Monster } from '../src/hazard.js'
import { createRuneAltar } from '../src/altar.js'

describe('Location', () => {
  it('starts as an empty floor tile', () => {
    const location = new Location({ row: 2, col: 3 })

    expect(location.row).toBe(2)
    expect(location.col).toBe(3)
    expect(location.type).toBe(LOCATION_TYPE.FLOOR)
    expect(location.items).toEqual([])
    expect(location.hazards).toEqual([])
    expect(location.altar).toBeNull()
    expect(location.hasAltar).toBe(false)
    expect(location.visited).toBe(false)
    expect(location.explored).toBe(false)
    expect(location.unmasked).toBe(false)
  })

  it('is walkable unless it is a wall', () => {
    expect(new Location().isWalkable).toBe(true)
    expect(new Location({ type: LOCATION_TYPE.WALL }).isWalkable).toBe(false)
    expect(new Location({ type: LOCATION_TYPE.RUBBLE }).isWalkable).toBe(false)
    expect(new Location({ type: LOCATION_TYPE.EXIT }).isWalkable).toBe(true)
  })

  it('adds and removes items', () => {
    const location = new Location()
    const item = new Item({ name: 'Potion' })

    location.addItem(item)

    expect(location.hasItems).toBe(true)
    expect(location.items).toContain(item)
    expect(location.removeItem(item)).toBe(true)
    expect(location.hasItems).toBe(false)
    expect(location.removeItem(item)).toBe(false)
  })

  it('adds and removes hazards', () => {
    const location = new Location()
    const trap = new Hazard()

    location.addHazard(trap)

    expect(location.hasHazards).toBe(true)
    expect(location.removeHazard(trap)).toBe(true)
    expect(location.removeHazard(trap)).toBe(false)
  })

  it('places a rune altar and reports its state', () => {
    const location = new Location({ row: 2, col: 2, description: 'a carved slab.' })
    const altar = createRuneAltar()

    expect(location.setAltar(altar)).toBe(location)
    expect(location.type).toBe(LOCATION_TYPE.ALTAR)
    expect(location.hasAltar).toBe(true)

    altar.wake()

    expect(location.describe()).toContain('Moon Altar')
    expect(location.describe()).toContain('awake')
  })

  it('ignores dead hazards when reporting danger', () => {
    const location = new Location()
    location.addHazard(new Hazard())
    location.hazards[0].triggered = true

    expect(location.hasHazards).toBe(false)
  })

  it('keeps living monsters as danger', () => {
    const location = new Location()
    const monster = new Monster({ hp: 2 })
    location.addHazard(monster)

    monster.hit(2)

    expect(location.hasHazards).toBe(false)
  })

  it('describes its contents', () => {
    const location = new Location({ row: 1, col: 1, description: 'a small stone room.' })
    location.addItem(new Item({ name: 'Potion' }))
    location.addHazard(new Hazard({ name: 'Spike Trap' }))

    const text = location.describe()

    expect(text).toContain('(1, 1)')
    expect(text).toContain('a small stone room.')
    expect(text).toContain('Potion')
    expect(text).toContain('Spike Trap')
  })

  it('falls back to a default description', () => {
    expect(new Location().describe()).toContain('stone floor')
  })
})
