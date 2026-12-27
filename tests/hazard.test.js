import { describe, it, expect } from 'vitest'
import {
  Hazard,
  Monster,
  createEmberSwamp,
  createEmberWarden,
  createGoblin,
  createSpikeTrap
} from '../src/hazard.js'
import { Player } from '../src/player.js'

describe('Hazard', () => {
  it('stores its name, description, damage and kind', () => {
    const hazard = new Hazard({ name: 'Spikes', description: 'very sharp.', damage: 7 })

    expect(hazard.name).toBe('Spikes')
    expect(hazard.description).toBe('very sharp.')
    expect(hazard.damage).toBe(7)
    expect(hazard.kind).toBe('trap')
  })

  it('is alive until it is applied', () => {
    const hazard = new Hazard()

    expect(hazard.isAlive).toBe(true)

    hazard.apply(new Player())

    expect(hazard.triggered).toBe(true)
    expect(hazard.isAlive).toBe(false)
  })

  it('hurts the player when applied', () => {
    const player = new Player({ hp: 100 })
    const hazard = new Hazard({ damage: 15 })

    const outcome = hazard.apply(player)

    expect(outcome.damage).toBe(15)
    expect(player.hp).toBe(85)
    expect(outcome.message).toContain('Spike Trap')
  })

  it('respects the armor of the player', () => {
    const player = new Player({ hp: 100, armor: 5 })
    const outcome = new Hazard({ damage: 15 }).apply(player)

    expect(outcome.damage).toBe(10)
    expect(player.hp).toBe(90)
  })
})

describe('Monster', () => {
  it('starts with full hit points and is alive', () => {
    const monster = new Monster({ name: 'Goblin', hp: 4, damage: 6, points: 7 })

    expect(monster.hp).toBe(4)
    expect(monster.maxHp).toBe(4)
    expect(monster.points).toBe(7)
    expect(monster.isAlive).toBe(true)
    expect(monster.kind).toBe('monster')
  })

  it('keeps attacking until its hit points reach zero', () => {
    const monster = new Monster({ hp: 3 })

    expect(monster.hit(2).killed).toBe(false)
    expect(monster.isAlive).toBe(true)

    const final = monster.hit(2)

    expect(final.killed).toBe(true)
    expect(final.hp).toBe(0)
    expect(monster.isAlive).toBe(false)
  })

  it('damages the player on apply', () => {
    const player = new Player({ hp: 50 })
    const monster = new Monster({ damage: 9 })

    const outcome = monster.apply(player)

    expect(outcome.damage).toBe(9)
    expect(player.hp).toBe(41)
    expect(outcome.message).toContain(monster.name)
  })
})

describe('hazard factories', () => {
  it('creates a tougher goblin', () => {
    const goblin = createGoblin()

    expect(goblin).toBeInstanceOf(Monster)
    expect(goblin.hp).toBe(8)
    expect(goblin.damage).toBe(10)
    expect(goblin.points).toBe(10)
  })

  it('creates a boss warden that is tougher', () => {
    const warden = createEmberWarden()

    expect(warden.hp).toBe(20)
    expect(warden.damage).toBe(18)
    expect(warden.points).toBe(30)
  })

  it('creates a one shot spike trap', () => {
    const trap = createSpikeTrap()

    expect(trap.oneShot).toBe(true)
    expect(trap.kind).toBe('trap')
    expect(trap.damage).toBe(17)
  })

  it('creates a swamp that stays on the map', () => {
    const swamp = createEmberSwamp()

    expect(swamp.oneShot).toBe(false)
    expect(swamp.kind).toBe('swamp')
    expect(swamp.damage).toBe(10)
  })
})
