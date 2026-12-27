/**
 * Renders the game with the DOM. Every visual decision is expressed through
 * CSS classes, the renderer never writes inline styles.
 * @module renderer
 */

import { LOCATION_TYPE } from './location.js'
import { GAME_STATE } from './game.js'

/** Icons used for the different tile types. */
const TILE_ICONS = {
  [LOCATION_TYPE.WALL]: '▦',
  [LOCATION_TYPE.RUBBLE]: '▧',
  [LOCATION_TYPE.FLOOR]: '',
  [LOCATION_TYPE.EXIT]: '✦',
  [LOCATION_TYPE.TREASURE]: '💎',
  [LOCATION_TYPE.ALTAR]: '◆'
}

/** Local sprite sheets used instead of emoji for characters, items and obstacles. */
const SPRITES = {
  player: 'assets/sprites/player.svg',
  exit: 'assets/sprites/exit-door.svg',
  rubble: 'assets/sprites/rubble.svg'
}

const ITEM_SPRITES = {
  'Healing Potion': 'assets/sprites/healing-potion.svg',
  'Ember Sword': 'assets/sprites/ember-sword.svg',
  'Bone Shield': 'assets/sprites/bone-shield.svg',
  Torch: 'assets/sprites/torch.svg',
  'Ember Shard': 'assets/sprites/ember-shard.svg'
}

const HAZARD_SPRITES = {
  'Ash Goblin': 'assets/sprites/ash-goblin.svg',
  'Ember Warden': 'assets/sprites/ember-warden.svg',
  'Spike Trap': 'assets/sprites/spike-trap.svg',
  'Boiling Swamp': 'assets/sprites/boiling-swamp.svg'
}

const ALTAR_SPRITES = {
  moon: 'assets/sprites/altar-moon.svg',
  ash: 'assets/sprites/altar-ash.svg',
  flame: 'assets/sprites/altar-flame.svg'
}

/** Class names used by the stylesheet. */
export const CSS = {
  hidden: 'is-hidden',
  damaged: 'is-damaged',
  tile: 'tile',
  player: 'is-player',
  lit: 'is-lit',
  unknown: 'is-unknown',
  fresh: 'is-fresh',
  hazard: 'has-hazard',
  item: 'has-item',
  sprite: 'has-sprite',
  altar: 'is-altar',
  altarLit: 'is-seal-lit',
  step: 'is-step',
  blocked: 'is-blocked',
  attacking: 'is-attacking',
  killing: 'is-strike-kill',
  hurt: 'is-hurt',
  picking: 'is-picking',
  casting: 'is-casting',
  awakening: 'is-awakening',
  runeReject: 'is-rune-reject',
  looking: 'is-looking',
  exitLocked: 'is-exit-locked',
  exitReady: 'is-exit-ready',
  inventoryUpdated: 'is-updated',
  messageError: 'is-error',
  fog: 'is-fog',
  aiming: 'is-aiming',
  torchTarget: 'is-torch-target',
  attacked: 'is-attacked',
  struckKill: 'is-struck-kill'
}

/**
 * Turns the game state into DOM nodes: the map, the status lines, the pack
 * with one description per item, and the end of run message.
 */
export class Renderer {
  /**
   * @param {Document} document - Document used to create and query nodes.
   */
  constructor (document) {
    this.document = document
    this.boardPainted = false
  }

  /**
   * Shorthand for getElementById.
   * @param {string} id - Element id.
   * @returns {HTMLElement|null} The element when it exists.
   */
  byId (id) {
    if (!this.document) {
      return null
    }

    return this.document.getElementById(id)
  }

  /**
   * Shows one of the two screens.
   * @param {'welcome'|'game'} screen - Screen to display.
   * @returns {'welcome'|'game'} The shown screen.
   */
  showScreen (screen) {
    const welcome = this.byId('welcome-screen')
    const game = this.byId('game-screen')

    if (welcome) {
      welcome.classList.toggle(CSS.hidden, screen !== 'welcome')
    }

    if (game) {
      game.classList.toggle(CSS.hidden, screen !== 'game')
    }

    return screen
  }

  /**
   * Renders everything that depends on the game state.
   * @param {import('./game.js').Game} game - Game to draw.
   * @returns {Renderer} The renderer itself, for chaining.
   */
  render (game) {
    this.renderBoard(game)
    this.renderStatus(game)
    this.renderRite(game)
    this.renderMessage(game)
    this.renderInventory(game)
    this.renderBanner(game)

    return this
  }

  /**
   * Builds the tile for one location.
   * @param {import('./location.js').Location} location - Location to draw.
   * @param {import('./game.js').Game} game - Game that owns the location.
   * @returns {HTMLElement} The finished tile element.
   */
  createTile (location, game) {
    const tile = this.document.createElement('div')
    const { player } = game
    const event = game.lastEvent || {}
    const isPlayerHere = player.position.row === location.row && player.position.col === location.col
    const hazard = location.hazards.find((entry) => entry.isAlive)
    const item = location.items[0]
    const altar = location.altar || null
    const explored = Boolean(location.explored) || isPlayerHere
    const isTorchTarget = Boolean(game.targetingTorch && game.torchTarget &&
      game.torchTarget.row === location.row && game.torchTarget.col === location.col)

    tile.classList.add(CSS.tile)
    tile.classList.add(`tile--${location.type}`)
    tile.dataset.row = String(location.row)
    tile.dataset.col = String(location.col)

    if (isTorchTarget) {
      tile.classList.add(CSS.torchTarget)
    }

    if (!explored) {
      tile.classList.add(CSS.fog)
      tile.dataset.visibility = 'fog'

      if (typeof tile.setAttribute === 'function') {
        tile.setAttribute('aria-label', `unexplored tile at ${location.row}, ${location.col}`)
      }

      return tile
    }

    tile.classList.add(CSS.lit)
    tile.dataset.visibility = 'explored'

    if (isPlayerHere) {
      tile.classList.add(CSS.player)

      if (event.type === 'move' && event.ok) {
        tile.classList.add(CSS.step)
      }

      if (event.type === 'move' && !event.ok && event.reason !== 'inactive') {
        tile.classList.add(CSS.blocked)
      }

      if (event.hurt) {
        tile.classList.add(CSS.hurt)
      }

      if (event.type === 'attack' && event.ok) {
        tile.classList.add(event.killed ? CSS.killing : CSS.attacking)
      }

      if (event.type === 'pickup' && event.ok) {
        tile.classList.add(CSS.picking)
      }

      if (event.type === 'use' && event.ok) {
        tile.classList.add(CSS.casting)
      }

      if (event.type === 'torch' && event.ok && !event.cancelled && !event.targeting) {
        tile.classList.add(CSS.casting)
      }

      if (event.type === 'altar' && event.ok) {
        tile.classList.add(CSS.awakening)
      }

      if (event.type === 'altar' && event.rejected) {
        tile.classList.add(CSS.runeReject)
      }

      if (event.type === 'look' && event.ok) {
        tile.classList.add(CSS.looking)
      }
    }

    if (event.type === 'attack' && event.ok && event.target && !isPlayerHere &&
      event.target.row === location.row && event.target.col === location.col) {
      tile.classList.add(event.killed ? CSS.struckKill : CSS.attacked)
    }

    if (hazard) {
      tile.classList.add(CSS.hazard)
    }

    if (item) {
      tile.classList.add(CSS.item)
    }

    if (altar) {
      tile.classList.add(CSS.altar)
      tile.dataset.altar = altar.id

      if (altar.lit) {
        tile.classList.add(CSS.altarLit)
      }
    }

    if (location.type === LOCATION_TYPE.EXIT) {
      const open = typeof game.isExitOpen === 'function' && game.isExitOpen()
      tile.classList.add(open ? CSS.exitReady : CSS.exitLocked)
    }

    let sprite = null
    let icon = ''
    let label

    if (isPlayerHere) {
      tile.classList.add(CSS.player)
      sprite = SPRITES.player
      label = 'Ash Walker'
    } else if (hazard) {
      if (hazard.concealed && !location.unmasked) {
        icon = '?'
        tile.classList.add(CSS.unknown)
        label = 'unknown hazard'
      } else {
        icon = hazard.icon
        sprite = HAZARD_SPRITES[hazard.name] || null
        label = hazard.name
      }
    } else if (item) {
      if (item.concealed && !location.unmasked) {
        icon = '?'
        tile.classList.add(CSS.unknown)
        label = 'unknown item'
      } else {
        icon = item.icon
        sprite = ITEM_SPRITES[item.name] || null
        label = item.name
      }
    } else if (altar) {
      icon = altar.icon
      sprite = ALTAR_SPRITES[altar.id] || null
      label = altar.name
    } else if (location.type === LOCATION_TYPE.EXIT) {
      icon = TILE_ICONS[location.type]
      sprite = SPRITES.exit
      label = 'sealed exit'
    } else if (location.type === LOCATION_TYPE.RUBBLE) {
      icon = TILE_ICONS[location.type]
      sprite = SPRITES.rubble
      label = 'collapsed rubble'
    } else if (location.type === LOCATION_TYPE.WALL) {
      icon = TILE_ICONS[location.type]
      label = 'stone wall'
    } else {
      icon = ''
      label = `floor at ${location.row}, ${location.col}`
    }

    if (sprite) {
      tile.classList.add(CSS.sprite)
      tile.appendChild(this.createSprite(sprite))
    } else {
      tile.textContent = icon
    }

    if (typeof tile.setAttribute === 'function') {
      tile.setAttribute('aria-label', label)
    }

    return tile
  }

  /**
   * Creates a decorative image node for a local SVG sprite.
   * @param {string} source - Path to the SVG file.
   * @param {string} [className] - Optional class name.
   * @returns {HTMLElement} The image element.
   */
  createSprite (source, className = 'tile__sprite') {
    const image = this.document.createElement('img')
    image.classList.add(className)
    image.src = source
    image.alt = ''

    if (typeof image.setAttribute === 'function') {
      image.setAttribute('aria-hidden', 'true')
    }

    return image
  }

  /**
   * Draws the whole map.
   * @param {import('./game.js').Game} game - Game to draw.
   * @returns {HTMLElement|null} The board element.
   */
  renderBoard (game) {
    const board = this.byId('board')

    if (!board) {
      return null
    }

    const fragment = this.document.createDocumentFragment()

    for (const size of [5, 7, 9, 11, 13]) {
      board.classList.remove(`board--size-${size}`)
    }

    board.classList.add(`board--size-${game.world.size}`)
    board.classList.toggle(CSS.aiming, Boolean(game.targetingTorch))
    board.dataset.size = String(game.world.size)

    for (const row of game.world.grid) {
      for (const location of row) {
        fragment.appendChild(this.createTile(location, game))
      }
    }

    // The tiles only animate in on the very first paint of the board, so
    // walking around repaints the map without making the whole thing flash.
    board.classList.toggle(CSS.fresh, !this.boardPainted)
    this.boardPainted = true

    board.replaceChildren(fragment)
    board.classList.remove(CSS.damaged)

    if (game.lastEvent && game.lastEvent.hurt === true) {
      board.classList.add(CSS.damaged)
    }

    return board
  }

  /**
   * Writes the single line of numbers above the map.
   * @param {import('./game.js').Game} game - Game to read from.
   * @returns {HTMLElement|null} The status element.
   */
  renderStatus (game) {
    const status = this.byId('status-value')

    if (!status) {
      return null
    }

    const { player } = game
    const torches = player.inventory.filter((item) => item.name === 'Torch').length

    status.textContent = `Health ${player.hp} / ${player.maxHp} · Score ${player.score} · Turn ${game.turn} · Torch ${torches}`

    return status
  }

  /**
   * Writes the ritual progress in the order inscribed at the entry.
   * @param {import('./game.js').Game} game - Game to read from.
   * @returns {HTMLElement|null} The ritual line element.
   */
  renderRite (game) {
    const rite = this.byId('rite-value')

    if (!rite) {
      return null
    }

    const altars = game.world.altars || []

    if (altars.length === 0) {
      rite.textContent = 'Vault rite · no rune seals in this chamber'
      return rite
    }

    const steps = altars.map((altar) => `${altar.lit ? '◆' : '◇'} ${altar.sealName}`)
    rite.textContent = `Vault rite ${game.world.riteStep}/${altars.length} · ${steps.join(' → ')}`

    return rite
  }

  /**
   * Writes the newest log line as the compact action feedback below the map.
   * @param {import('./game.js').Game} game - Game to read from.
   * @returns {HTMLElement|null} The message element.
   */
  renderMessage (game) {
    const message = this.byId('message-value')

    if (!message) {
      return null
    }

    const messages = game.messages || []
    const latest = messages[messages.length - 1] || ''
    const event = game.lastEvent || {}
    message.textContent = latest
    message.classList.toggle(CSS.messageError, event.ok === false)

    return message
  }

  /**
   * Rebuilds the pack, one line per item including its description.
   * @param {import('./game.js').Game} game - Game to read from.
   * @returns {HTMLElement|null} The inventory list element.
   */
  renderInventory (game) {
    const list = this.byId('inventory')

    if (!list) {
      return null
    }

    const fragment = this.document.createDocumentFragment()
    const event = game.lastEvent || {}
    const changed = event.ok === true && (event.type === 'pickup' || event.type === 'use')
    list.classList.toggle(CSS.inventoryUpdated, changed)

    if (game.player.inventory.length === 0) {
      const empty = this.document.createElement('li')
      empty.classList.add('inventory__empty')
      empty.textContent = 'Your pack is empty. Press E on a tile to pick up items or awaken a rune altar.'
      fragment.appendChild(empty)
    }

    game.player.inventory.forEach((item, index) => {
      const entry = this.document.createElement('li')
      entry.classList.add('inventory__item')
      const sprite = ITEM_SPRITES[item.name]

      if (sprite) {
        entry.appendChild(this.createSprite(sprite, 'inventory__icon'))
      }

      const label = this.document.createElement('span')
      label.classList.add('inventory__label')
      label.textContent = `${index + 1}. ${item.name} — ${item.description}`
      entry.appendChild(label)
      fragment.appendChild(entry)
    })

    list.replaceChildren(fragment)

    return list
  }

  /**
   * Shows or hides the end of run message.
   * @param {import('./game.js').Game} game - Game to read from.
   * @returns {HTMLElement|null} The banner element.
   */
  renderBanner (game) {
    const banner = this.byId('banner')
    const title = this.byId('banner-title')
    const text = this.byId('banner-text')

    if (!banner) {
      return null
    }

    const finished = game.state === GAME_STATE.WON || game.state === GAME_STATE.LOST
    banner.classList.toggle(CSS.hidden, !finished)

    if (!finished) {
      return banner
    }

    const won = game.state === GAME_STATE.WON

    if (title) {
      title.textContent = won ? 'You escaped' : 'You fell'
    }

    if (text) {
      text.textContent = won
        ? `Out in ${game.turn} turns with the Ember Shard. Score ${game.player.score}.`
        : `The vault kept you at turn ${game.turn}. Score ${game.player.score}.`
    }

    return banner
  }
}
