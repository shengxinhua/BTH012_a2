import { describe, it, expect } from 'vitest'
import {
  Item,
  createBoneShield,
  createEmberShard,
  createEmberSword,
  createHealingPotion,
  createTorch
} from '../src/item.js'
import { Player } from '../src/player.js'

describe('Item', () => {
  it('stores name, description, icon and value', () => {
    const item = new Item({ name: 'Pebble', description: 'a small rock.', icon: '🪨', value: 1 })

    expect(item.name).toBe('Pebble')
    expect(item.description).toBe('a small rock.')
    expect(item.icon).toBe('🪨')
    expect(item.value).toBe(1)
  })

  it('falls back to default values', () => {
    const item = new Item()

    expect(item.name).toBe('Unknown item')
    expect(item.description).toBe('')
    expect(item.actionNames).toEqual([])
  })

  it('lists the action names of the action map', () => {
    const item = new Item({ actions: { drink: () => ({ ok: true, message: '' }) } })

    expect(item.actionNames).toEqual(['drink'])
  })

  it('knows which actions exist', () => {
    const item = new Item({ actions: { drink: () => ({ ok: true, message: '' }) } })

    expect(item.hasAction('drink')).toBe(true)
    expect(item.hasAction('throw')).toBe(false)
  })

  it('returns a failure result for an unknown action', () => {
    const item = new Item({ name: 'Pebble' })
    const result = item.use('throw', new Player())

    expect(result.ok).toBe(false)
    expect(result.message).toContain('Pebble')
  })

  it('describes itself in one line', () => {
    const item = new Item({ name: 'Pebble', description: 'very heavy.', icon: '🪨' })

    expect(item.describe()).toContain('Pebble')
    expect(item.describe()).toContain('very heavy.')
  })
})

describe('createHealingPotion', () => {
  it('heals the player and leaves the inventory', () => {
    const player = new Player({ hp: 40, maxHp: 100 })
    const potion = createHealingPotion()
    player.addItem(potion)

    const result = potion.use('drink', player)

    expect(result.ok).toBe(true)
    expect(player.hp).toBe(65)
    expect(player.inventory).toHaveLength(0)
  })

  it('refuses to heal a player at full health', () => {
    const player = new Player({ hp: 100 })
    const potion = createHealingPotion()
    player.addItem(potion)

    const result = potion.use('drink', player)

    expect(result.ok).toBe(false)
    expect(player.inventory).toHaveLength(1)
  })
})

describe('createEmberSword', () => {
  it('raises attack power by four and is consumed', () => {
    const player = new Player({ attack: 10 })
    const sword = createEmberSword()
    player.addItem(sword)

    sword.use('equip', player)

    expect(player.attack).toBe(14)
    expect(player.swordEquipped).toBe(true)
    expect(player.inventory).toHaveLength(0)
  })
})

describe('createBoneShield', () => {
  it('raises armor by three and is consumed', () => {
    const player = new Player()
    const shield = createBoneShield()
    player.addItem(shield)

    shield.use('equip', player)

    expect(player.armor).toBe(3)
    expect(player.inventory).toHaveLength(0)
  })
})

describe('createTorch', () => {
  it('asks the game to enter Torch aiming mode', () => {
    const player = new Player()
    const torch = createTorch()
    player.addItem(torch)
    let received = null
    const game = {
      beginTorchTargeting: (item) => {
        received = item
        return { ok: true, targeting: true, message: 'aim' }
      }
    }

    const result = torch.use('light', player, game)

    expect(result.ok).toBe(true)
    expect(result.targeting).toBe(true)
    expect(received).toBe(torch)
    expect(player.inventory).toContain(torch)
  })

  it('fails clearly when there is no game to choose a target', () => {
    const torch = createTorch()

    const result = torch.use('light', new Player())

    expect(result.ok).toBe(false)
    expect(result.message).toContain('target')
  })
})

describe('createEmberShard', () => {
  it('is the quest item without any action', () => {
    const shard = createEmberShard()

    expect(shard.name).toBe('Ember Shard')
    expect(shard.actionNames).toEqual([])
  })
})
