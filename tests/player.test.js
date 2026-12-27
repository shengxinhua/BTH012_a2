import { describe, it, expect } from 'vitest'
import { Player } from '../src/player.js'
import { Item } from '../src/item.js'

describe('Player', () => {
  it('starts with the default values', () => {
    const player = new Player()

    expect(player.name).toBe('Ash Walker')
    expect(player.hp).toBe(250)
    expect(player.maxHp).toBe(250)
    expect(player.attack).toBe(7)
    expect(player.armor).toBe(0)
    expect(player.capacity).toBe(5)
    expect(player.inventory).toEqual([])
    expect(player.score).toBe(0)
    expect(player.hasLight).toBe(false)
    expect(player.swordEquipped).toBe(false)
  })

  it('accepts custom values and copies the position', () => {
    const position = { row: 2, col: 3 }
    const player = new Player({ name: 'Ming', hp: 50, attack: 4, position })

    expect(player.name).toBe('Ming')
    expect(player.hp).toBe(50)
    expect(player.maxHp).toBe(50)
    expect(player.attack).toBe(4)
    expect(player.position).toEqual({ row: 2, col: 3 })
    expect(player.position).not.toBe(position)
  })

  it('is alive while health is above zero', () => {
    const player = new Player({ hp: 1 })

    expect(player.isAlive).toBe(true)
    player.takeDamage(1)
    expect(player.isAlive).toBe(false)
  })

  it('reduces incoming damage by the armor value', () => {
    const player = new Player({ hp: 100, armor: 4 })

    expect(player.takeDamage(10)).toBe(6)
    expect(player.hp).toBe(94)
  })

  it('never returns more damage than the remaining health', () => {
    const player = new Player({ hp: 3 })

    expect(player.takeDamage(99)).toBe(3)
    expect(player.hp).toBe(0)
  })

  it('never heals above the maximum health', () => {
    const player = new Player({ hp: 90, maxHp: 100 })

    expect(player.heal(50)).toBe(10)
    expect(player.hp).toBe(100)
  })

  it('ignores negative healing', () => {
    const player = new Player({ hp: 40 })

    expect(player.heal(-10)).toBe(0)
    expect(player.hp).toBe(40)
  })

  it('loses direct health through bleed even when armor is high', () => {
    const player = new Player({ hp: 5, armor: 10 })

    expect(player.bleed(1)).toBe(1)
    expect(player.hp).toBe(4)
    expect(player.bleed(99)).toBe(4)
    expect(player.hp).toBe(0)
  })

  it('moves to a new position', () => {
    const player = new Player()
    const result = player.moveTo({ row: 5, col: 6 })

    expect(result).toEqual({ row: 5, col: 6 })
    expect(player.position).toEqual({ row: 5, col: 6 })
  })
})

describe('Player inventory', () => {
  it('adds items while there is room', () => {
    const player = new Player({ capacity: 2 })

    expect(player.addItem(new Item({ name: 'a' }))).toBe(true)
    expect(player.addItem(new Item({ name: 'b' }))).toBe(true)
    expect(player.inventory).toHaveLength(2)
  })

  it('refuses items when the inventory is full', () => {
    const player = new Player({ capacity: 1 })
    player.addItem(new Item({ name: 'a' }))

    expect(player.isInventoryFull).toBe(true)
    expect(player.addItem(new Item({ name: 'b' }))).toBe(false)
    expect(player.inventory).toHaveLength(1)
  })

  it('removes an item by reference', () => {
    const player = new Player()
    const item = new Item({ name: 'a' })
    player.addItem(item)

    expect(player.removeItem(item)).toBe(true)
    expect(player.removeItem(item)).toBe(false)
    expect(player.inventory).toHaveLength(0)
  })

  it('removes the first item with a given name', () => {
    const player = new Player()
    player.addItem(new Item({ name: 'Potion' }))
    player.addItem(new Item({ name: 'Potion' }))

    const removed = player.removeItemByName('Potion')

    expect(removed.name).toBe('Potion')
    expect(player.inventory).toHaveLength(1)
    expect(player.removeItemByName('nothing')).toBeNull()
  })

  it('tells whether an item is carried', () => {
    const player = new Player()
    player.addItem(new Item({ name: 'Ember Shard' }))

    expect(player.hasItem('Ember Shard')).toBe(true)
    expect(player.hasItem('Torch')).toBe(false)
  })
})


