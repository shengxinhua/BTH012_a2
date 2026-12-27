import { describe, it, expect } from 'vitest'
import { CSS, Renderer } from '../src/renderer.js'
import { Game, GAME_STATE } from '../src/game.js'
import { World } from '../src/world.js'
import { Player } from '../src/player.js'
import { Monster } from '../src/hazard.js'
import { createEmberShard, createHealingPotion, createTorch } from '../src/item.js'
import { createRuneAltar } from '../src/altar.js'
import { LOCATION_TYPE } from '../src/location.js'
import { createFakeDocument } from './helpers/fakeDom.js'

const IDS = [
  'welcome-screen',
  'game-screen',
  'board',
  'status-value',
  'rite-value',
  'message-value',
  'inventory',
  'banner',
  'banner-title',
  'banner-text'
]

/** Builds a renderer, a running game and the fake document behind them. */
function setup (player = new Player()) {
  const documentRef = createFakeDocument(IDS)
  const renderer = new Renderer(documentRef)
  const world = new World({ size: 5, seed: 3 })
  const game = new Game({ world, player })
  game.start()

  return { documentRef, renderer, game }
}

/** Finds one rendered tile by its grid coordinates. */
function tileAt (documentRef, row, col) {
  return documentRef.getElementById('board').children.find((tile) => tile.dataset.row === String(row) && tile.dataset.col === String(col))
}

describe('Renderer screens', () => {
  it('hides the game screen on the welcome screen', () => {
    const { documentRef, renderer } = setup()

    renderer.showScreen('welcome')

    expect(documentRef.getElementById('welcome-screen').classList.contains(CSS.hidden)).toBe(false)
    expect(documentRef.getElementById('game-screen').classList.contains(CSS.hidden)).toBe(true)
  })

  it('shows the game screen', () => {
    const { documentRef, renderer } = setup()

    expect(renderer.showScreen('game')).toBe('game')
    expect(documentRef.getElementById('welcome-screen').classList.contains(CSS.hidden)).toBe(true)
    expect(documentRef.getElementById('game-screen').classList.contains(CSS.hidden)).toBe(false)
  })
})

describe('Renderer board', () => {
  it('draws one tile per location', () => {
    const { documentRef, renderer, game } = setup()

    renderer.renderBoard(game)

    const board = documentRef.getElementById('board')
    expect(board.children).toHaveLength(25)
    expect(board.classList.contains('board--size-5')).toBe(true)
    expect(board.dataset.size).toBe('5')
    expect(board.children[0].dataset.row).toBe('0')
    expect(board.children[0].classList.contains('tile--wall')).toBe(true)
  })

  it('marks the tile the player stands on', () => {
    const { documentRef, renderer, game } = setup()

    renderer.renderBoard(game)

    const board = documentRef.getElementById('board')
    const playerTile = board.children.find((tile) => tile.classList.contains(CSS.player))

    expect(playerTile.dataset.row).toBe('1')
    expect(playerTile.dataset.col).toBe('1')
    expect(playerTile.classList.contains(CSS.sprite)).toBe(true)
    expect(playerTile.children[0].src).toBe('assets/sprites/player.svg')
    expect(playerTile.children[0].classList.contains('tile__sprite')).toBe(true)
  })

  it('covers unexplored tiles with fog and no floor dot', () => {
    const { documentRef, renderer, game } = setup()
    const hidden = game.world.grid.flat().find((location) => !location.explored)

    renderer.renderBoard(game)

    const tile = tileAt(documentRef, hidden.row, hidden.col)

    expect(tile.classList.contains(CSS.fog)).toBe(true)
    expect(tile.dataset.visibility).toBe('fog')
    expect(tile.textContent).toBe('')
    expect(tile.children).toHaveLength(0)
  })

  it('shows an ordinary monster as soon as its tile is explored', () => {
    const { documentRef, renderer, game } = setup()
    const location = game.world.getLocation(2, 2)
    location.type = LOCATION_TYPE.FLOOR
    location.items = []
    location.hazards = [new Monster({ concealed: false })]
    location.altar = null
    location.explored = true

    renderer.renderBoard(game)

    const tile = tileAt(documentRef, 2, 2)

    expect(tile.classList.contains(CSS.sprite)).toBe(true)
    expect(tile.children[0].src).toBe('assets/sprites/ash-goblin.svg')
  })

  it('shows a concealed monster as a question mark until its tile is unmasked', () => {
    const { documentRef, renderer, game } = setup()
    const location = game.world.getLocation(2, 2)
    location.type = LOCATION_TYPE.FLOOR
    location.items = []
    location.hazards = [new Monster({ concealed: true })]
    location.altar = null
    location.explored = true
    location.unmasked = false

    renderer.renderBoard(game)
    let tile = tileAt(documentRef, 2, 2)
    expect(tile.classList.contains(CSS.unknown)).toBe(true)
    expect(tile.textContent).toBe('?')

    location.unmasked = true
    renderer.renderBoard(game)
    tile = tileAt(documentRef, 2, 2)
    expect(tile.children[0].src).toBe('assets/sprites/ash-goblin.svg')
  })

  it('shows a concealed item as a question mark until its tile is unmasked', () => {
    const { documentRef, renderer, game } = setup()
    const location = game.world.getLocation(2, 2)
    location.type = LOCATION_TYPE.FLOOR
    location.hazards = []
    location.altar = null
    location.items = [createHealingPotion()]
    location.items[0].concealed = true
    location.explored = true
    location.unmasked = false

    renderer.renderBoard(game)
    let tile = tileAt(documentRef, 2, 2)
    expect(tile.textContent).toBe('?')

    location.unmasked = true
    renderer.renderBoard(game)
    tile = tileAt(documentRef, 2, 2)
    expect(tile.children[0].src).toBe('assets/sprites/healing-potion.svg')
  })

  it('shows the Torch aiming reticle and board aiming class over fog', () => {
    const { documentRef, renderer, game } = setup()
    const hidden = game.world.grid.flat().find((location) => !location.explored)
    game.targetingTorch = true
    game.torchTarget = { row: hidden.row, col: hidden.col }

    renderer.renderBoard(game)

    expect(documentRef.getElementById('board').classList.contains(CSS.aiming)).toBe(true)
    expect(tileAt(documentRef, hidden.row, hidden.col).classList.contains(CSS.torchTarget)).toBe(true)
  })

  it('shakes the board only for a damaging event, never a normal step', () => {
    const { documentRef, renderer, game } = setup()
    const board = documentRef.getElementById('board')

    game.remember('move', true, { hurt: false, trekLoss: 1 })
    renderer.renderBoard(game)
    expect(board.classList.contains(CSS.damaged)).toBe(false)

    game.remember('move', true, { hurt: true })
    renderer.renderBoard(game)

    expect(board.classList.contains(CSS.damaged)).toBe(true)

    game.remember('move', true, { hurt: false, trekLoss: 1 })
    renderer.renderBoard(game)
    expect(board.classList.contains(CSS.damaged)).toBe(false)
  })

  it('animates the tiles only on the first paint', () => {
    const { documentRef, renderer, game } = setup()
    const board = documentRef.getElementById('board')

    renderer.renderBoard(game)
    expect(board.classList.contains(CSS.fresh)).toBe(true)

    renderer.renderBoard(game)
    expect(board.classList.contains(CSS.fresh)).toBe(false)

    renderer.renderBoard(game)
    expect(board.classList.contains(CSS.fresh)).toBe(false)
  })

  it('marks the player tile with the movement action', () => {
    const { documentRef, renderer, game } = setup()
    game.remember('move', true, { hurt: false })

    renderer.renderBoard(game)

    const playerTile = documentRef.getElementById('board').children.find((tile) => tile.classList.contains(CSS.player))

    expect(playerTile.classList.contains(CSS.step)).toBe(true)
  })

  it('marks attack, pickup and item use actions on the player tile', () => {
    const { renderer, game } = setup()

    game.remember('attack', true, { killed: false })
    expect(renderer.createTile(game.world.getLocation(1, 1), game).classList.contains(CSS.attacking)).toBe(true)

    game.remember('attack', true, { killed: true })
    expect(renderer.createTile(game.world.getLocation(1, 1), game).classList.contains(CSS.killing)).toBe(true)

    game.remember('pickup', true)
    expect(renderer.createTile(game.world.getLocation(1, 1), game).classList.contains(CSS.picking)).toBe(true)

    game.remember('use', true)
    expect(renderer.createTile(game.world.getLocation(1, 1), game).classList.contains(CSS.casting)).toBe(true)
  })

  it('marks an adjacent monster tile when the Ember Sword attacks it', () => {
    const { renderer, game } = setup()
    const target = game.world.getLocation(1, 2)
    target.type = LOCATION_TYPE.FLOOR
    target.items = []
    target.altar = null
    target.hazards = [new Monster({ hp: 100, concealed: false })]
    target.explored = true
    target.unmasked = false
    game.remember('attack', true, { killed: false, target: { row: 1, col: 2 }, adjacent: true })

    expect(renderer.createTile(target, game).classList.contains(CSS.attacked)).toBe(true)

    target.hazards = []
    game.remember('attack', true, { killed: true, target: { row: 1, col: 2 }, adjacent: true })

    expect(renderer.createTile(target, game).classList.contains(CSS.struckKill)).toBe(true)
  })

  it('draws a rune altar and marks it when awakened', () => {
    const { renderer, game } = setup()
    const altar = createRuneAltar()
    game.world.getLocation(2, 2).setAltar(altar)
    game.world.getLocation(2, 2).explored = true

    const sleeping = renderer.createTile(game.world.getLocation(2, 2), game)

    expect(sleeping.children[0].src).toBe('assets/sprites/altar-moon.svg')
    expect(sleeping.classList.contains('tile--altar')).toBe(true)
    expect(sleeping.classList.contains(CSS.altarLit)).toBe(false)

    altar.wake()
    const awake = renderer.createTile(game.world.getLocation(2, 2), game)

    expect(awake.classList.contains(CSS.altarLit)).toBe(true)
  })

  it('shows whether the exit is locked or ready', () => {
    const { renderer, game } = setup()
    const exit = game.world.getLocation(3, 3)

    expect(renderer.createTile(exit, game).classList.contains(CSS.exitLocked)).toBe(true)
    expect(renderer.createTile(exit, game).children[0].src).toBe('assets/sprites/exit-door.svg')
    game.player.addItem(createEmberShard())
    game.world.altars = []
    game.world.riteStep = 0
    expect(renderer.createTile(exit, game).classList.contains(CSS.exitReady)).toBe(true)
  })

  it('uses dedicated sprites for rubble obstacles and shard treasure', () => {
    const { renderer, game } = setup()
    const rubble = game.world.getLocation(2, 2)
    rubble.type = LOCATION_TYPE.RUBBLE
    rubble.items = []
    rubble.hazards = []
    rubble.altar = null

    expect(renderer.createTile(rubble, game).children[0].src).toBe('assets/sprites/rubble.svg')

    const treasure = game.world.getLocation(2, 3)
    treasure.type = LOCATION_TYPE.TREASURE
    treasure.items = []
    treasure.hazards = []
    treasure.altar = null
    treasure.explored = true
    treasure.unmasked = false
    treasure.addItem(createEmberShard())

    expect(renderer.createTile(treasure, game).children[0].src).toBe('assets/sprites/ember-shard.svg')
  })

  it('draws explored plain floor tiles without a white dot', () => {
    const { renderer, game } = setup()
    const floor = game.world.getLocation(2, 3)
    floor.type = LOCATION_TYPE.FLOOR
    floor.items = []
    floor.hazards = []
    floor.altar = null
    floor.explored = true

    const tile = renderer.createTile(floor, game)

    expect(tile.textContent).toBe('')
    expect(tile.children).toHaveLength(0)
    expect(tile.classList.contains(CSS.fog)).toBe(false)
  })
})

describe('Renderer status line', () => {
  it('writes only player-facing health, score, turn and torch state', () => {
    const { documentRef, renderer, game } = setup()
    game.player.hp = 45
    game.player.score = 12
    game.turn = 4

    renderer.renderStatus(game)

    const text = documentRef.getElementById('status-value').textContent

    expect(text).toBe('Health 45 / 250 · Score 12 · Turn 4 · Torch 0')
    expect(text).not.toContain('Seed')
  })

  it('reports how many Torches the player carries', () => {
    const { documentRef, renderer, game } = setup()
    game.player.addItem(createTorch())
    game.player.addItem(createTorch())

    renderer.renderStatus(game)

    expect(documentRef.getElementById('status-value').textContent).toContain('Torch 2')
  })
})

describe('Renderer rite and feedback', () => {
  it('writes the rune order and progress', () => {
    const { documentRef, renderer, game } = setup()
    const first = createRuneAltar({ id: 'moon', sealName: 'Moon', icon: '☾', order: 0 })
    const second = createRuneAltar({ id: 'ash', sealName: 'Ash', icon: '♨', order: 1 })
    game.world.altars = [first, second]
    game.world.riteOrder = ['Moon', 'Ash']
    game.world.riteStep = 0

    renderer.renderRite(game)
    expect(documentRef.getElementById('rite-value').textContent).toBe('Vault rite 0/2 · ◇ Moon → ◇ Ash')

    first.wake()
    game.world.riteStep = 1
    renderer.renderRite(game)
    expect(documentRef.getElementById('rite-value').textContent).toBe('Vault rite 1/2 · ◆ Moon → ◇ Ash')
  })

  it('shows the latest message and flags failed actions', () => {
    const { documentRef, renderer, game } = setup()

    renderer.renderMessage(game)
    const message = documentRef.getElementById('message-value')

    expect(message.textContent).toContain('Inscription')
    expect(message.classList.contains(CSS.messageError)).toBe(false)

    game.move('north')
    game.move('north')
    renderer.renderMessage(game)

    expect(message.textContent).toContain('blocks the way')
    expect(message.classList.contains(CSS.messageError)).toBe(true)
  })

  it('flags the pack as updated after a pickup', () => {
    const { documentRef, renderer, game } = setup()
    game.remember('pickup', true)

    renderer.renderInventory(game)

    expect(documentRef.getElementById('inventory').classList.contains(CSS.inventoryUpdated)).toBe(true)
  })
})

describe('Renderer pack', () => {
  it('explains an empty pack', () => {
    const { documentRef, renderer, game } = setup()

    renderer.renderInventory(game)

    const list = documentRef.getElementById('inventory')
    expect(list.children).toHaveLength(1)
    expect(list.children[0].textContent).toContain('empty')
  })

  it('shows an item sprite and one numbered description line', () => {
    const { documentRef, renderer, game } = setup()
    game.player.addItem({ name: 'Torch', icon: '🔥', description: 'lights the whole vault.' })

    renderer.renderInventory(game)

    const line = documentRef.getElementById('inventory').children[0]

    expect(line.children[0].src).toBe('assets/sprites/torch.svg')
    expect(line.children[0].classList.contains('inventory__icon')).toBe(true)
    expect(line.children[1].textContent).toBe('1. Torch — lights the whole vault.')
  })
})

describe('Renderer banner', () => {
  it('stays hidden while the game is running', () => {
    const { documentRef, renderer, game } = setup()

    renderer.renderBanner(game)

    expect(documentRef.getElementById('banner').classList.contains(CSS.hidden)).toBe(true)
  })

  it('celebrates a win', () => {
    const { documentRef, renderer, game } = setup()
    game.end(GAME_STATE.WON)

    renderer.renderBanner(game)

    expect(documentRef.getElementById('banner').classList.contains(CSS.hidden)).toBe(false)
    expect(documentRef.getElementById('banner-title').textContent).toBe('You escaped')
    expect(documentRef.getElementById('banner-text').textContent).toContain('Ember Shard')
  })

  it('announces a loss', () => {
    const { documentRef, renderer, game } = setup()
    game.end(GAME_STATE.LOST)

    renderer.renderBanner(game)

    expect(documentRef.getElementById('banner-title').textContent).toBe('You fell')
  })
})

describe('Renderer robustness', () => {
  it('does nothing when the document has no elements', () => {
    const renderer = new Renderer(createFakeDocument([]))
    const game = new Game({ world: new World({ size: 5, seed: 3 }) })

    expect(renderer.render(game)).toBe(renderer)
    expect(renderer.byId('board')).toBeNull()
  })

  it('survives a missing document', () => {
    const renderer = new Renderer(null)

    expect(renderer.byId('board')).toBeNull()
    expect(renderer.renderBanner({ state: GAME_STATE.WON, turn: 0, player: { score: 0 } })).toBeNull()
  })
})
