import { describe, it, expect, vi } from 'vitest'
import { Controller, KEY_COMMANDS } from '../src/controller.js'
import { Game } from '../src/game.js'
import { Renderer } from '../src/renderer.js'
import { World } from '../src/world.js'
import { Location } from '../src/location.js'
import { createFakeDocument } from './helpers/fakeDom.js'

/** Builds a 5x5 world where every tile is an open floor. */
function createFloorWorld () {
  const world = new World({ size: 5, seed: 3 })
  world.grid = []

  for (let row = 0; row < 5; row += 1) {
    const cells = []
    for (let col = 0; col < 5; col += 1) {
      cells.push(new Location({ row, col }))
    }
    world.grid.push(cells)
  }

  return world
}

/** Builds a controller wired to fake DOM objects. */
function setup () {
  const documentRef = createFakeDocument(['board', 'banner', 'hp-value', 'hp-bar'])
  const renderer = new Renderer(documentRef)
  const game = new Game({ world: createFloorWorld() })
  game.start()
  const target = documentRef.createElement('div')
  const element = documentRef.createElement('main')
  const controller = new Controller({ game, renderer, target, element })

  return { documentRef, renderer, game, target, element, controller }
}

describe('Controller.mapKey', () => {
  it('maps the arrow keys to movements', () => {
    expect(Controller.mapKey('ArrowUp')).toEqual({ type: 'move', direction: 'north' })
    expect(Controller.mapKey('ArrowDown')).toEqual({ type: 'move', direction: 'south' })
    expect(Controller.mapKey('ArrowLeft')).toEqual({ type: 'move', direction: 'west' })
    expect(Controller.mapKey('ArrowRight')).toEqual({ type: 'move', direction: 'east' })
  })

  it('maps WASD in both cases', () => {
    expect(Controller.mapKey('w')).toEqual({ type: 'move', direction: 'north' })
    expect(Controller.mapKey('S')).toEqual({ type: 'move', direction: 'south' })
    expect(Controller.mapKey('a').direction).toBe('west')
    expect(Controller.mapKey('D').direction).toBe('east')
  })

  it('maps the action keys', () => {
    expect(Controller.mapKey(' ')).toEqual({ type: 'attack' })
    expect(Controller.mapKey('e')).toEqual({ type: 'interact' })
    expect(Controller.mapKey('E')).toEqual({ type: 'interact' })
    expect(Controller.mapKey('l')).toEqual({ type: 'look' })
    expect(Controller.mapKey('f')).toEqual({ type: 'fullscreen' })
    expect(Controller.mapKey('Escape')).toEqual({ type: 'cancel' })
  })

  it('maps the number keys to inventory slots', () => {
    expect(Controller.mapKey('1')).toEqual({ type: 'use', index: 0 })
    expect(Controller.mapKey('5')).toEqual({ type: 'use', index: 4 })
    expect(Controller.mapKey('6')).toBeNull()
  })

  it('ignores unknown keys and bad input', () => {
    expect(Controller.mapKey('q')).toBeNull()
    expect(Controller.mapKey(undefined)).toBeNull()
    expect(Controller.mapKey(42)).toBeNull()
  })

  it('exposes its key map', () => {
    expect(Object.keys(KEY_COMMANDS).length).toBeGreaterThan(10)
  })
})

describe('Controller.handleKeyDown', () => {
  it('forwards the command to the game and renders again', () => {
    const { controller, game, renderer } = setup()
    const handle = vi.spyOn(game, 'handleCommand')
    const render = vi.spyOn(renderer, 'render')
    const preventDefault = vi.fn()

    const result = controller.handleKeyDown({ key: 'ArrowDown', preventDefault })

    expect(result).toEqual({ type: 'move', direction: 'south' })
    expect(handle).toHaveBeenCalledWith({ type: 'move', direction: 'south' })
    expect(render).toHaveBeenCalledWith(game)
    expect(preventDefault).toHaveBeenCalled()
    expect(game.player.position).toEqual({ row: 2, col: 1 })
  })

  it('ignores keys that have no command', () => {
    const { controller, game } = setup()
    const handle = vi.spyOn(game, 'handleCommand')
    const preventDefault = vi.fn()

    expect(controller.handleKeyDown({ key: 'q', preventDefault })).toBeNull()
    expect(handle).not.toHaveBeenCalled()
    expect(preventDefault).not.toHaveBeenCalled()
  })

  it('toggles fullscreen with the f key', () => {
    const { controller, element, game } = setup()
    const handle = vi.spyOn(game, 'handleCommand')

    const command = controller.handleKeyDown({ key: 'f', preventDefault: vi.fn() })

    expect(command).toEqual({ type: 'fullscreen' })
    expect(element.requestFullscreen).toHaveBeenCalled()
    expect(handle).not.toHaveBeenCalled()
  })
})

describe('Controller binding', () => {
  it('registers a keydown listener on bind', () => {
    const { controller, target } = setup()

    controller.bind()

    expect(target.listeners.get('keydown')).toHaveLength(1)
  })

  it('plays the game when the browser sends a keydown event', () => {
    const { controller, target, game } = setup()

    controller.bind()
    target.dispatch('keydown', { key: 's', preventDefault: vi.fn() })

    expect(game.player.position).toEqual({ row: 2, col: 1 })
  })

  it('removes the listener on unbind', () => {
    const { controller, target, game } = setup()

    controller.bind()
    controller.unbind()
    target.dispatch('keydown', { key: 's', preventDefault: vi.fn() })

    expect(target.listeners.get('keydown')).toHaveLength(0)
    expect(game.player.position).toEqual({ row: 1, col: 1 })
  })

  it('works without a target', () => {
    const game = new Game({ seed: 4 })
    const controller = new Controller({ game, renderer: new Renderer(null) })

    expect(controller.bind()).toBe(controller)
    expect(controller.unbind()).toBe(controller)
  })
})
