/**
 * Entry point: builds the game, the renderer and the keyboard controller and
 * wires the buttons of the welcome screen.
 * @module main
 */

import { Game } from './game.js'
import { Renderer } from './renderer.js'
import { Controller } from './controller.js'
import { toggleFullscreen } from './fullscreen.js'

/**
 * Reads the dungeon seed from the url, for example ?seed=42.
 * @param {Location|string} [source] - Window location or a query string.
 * @returns {number|null} The requested seed, or null when the url has none.
 */
export function readSeed (source) {
  let search = ''

  if (typeof source === 'string') {
    search = source
  } else if (source && typeof source.search === 'string') {
    search = source.search
  }

  const params = new URLSearchParams(search)
  const value = Number.parseInt(params.get('seed') || '', 10)

  return Number.isInteger(value) ? value : null
}

/**
 * Picks a seed for a brand new map.
 * @param {() => number} [random] - Random source, injectable for tests.
 * @returns {number} A fresh integer seed.
 */
export function randomSeed (random = Math.random) {
  return Math.floor(random() * 1000000)
}

/**
 * Boots the game inside the browser.
 * @returns {{game: Game, renderer: Renderer, controller: Controller}} Created objects.
 */
export function boot () {
  const urlSeed = readSeed(window.location)

  // A seed in the url pins one vault and every "Play again" replays it.
  // Without one, each visit and each replay builds a brand new map.
  const nextSeed = () => (Number.isInteger(urlSeed) ? urlSeed : randomSeed())
  const game = new Game({ seed: nextSeed() })
  const renderer = new Renderer(document)
  const app = document.getElementById('app')
  const controller = new Controller({ game, renderer, target: window, element: app })

  const startButton = document.getElementById('start-button')
  const restartButton = document.getElementById('restart-button')
  const fullscreenButton = document.getElementById('fullscreen-button')
  const objectiveText = document.getElementById('objective-text')

  if (objectiveText) {
    objectiveText.textContent = game.objective
  }

  if (startButton) {
    startButton.addEventListener('click', () => {
      game.start()

      if (objectiveText) {
        objectiveText.textContent = game.objective
      }

      renderer.showScreen('game')
      renderer.render(game)
    })
  }

  if (restartButton) {
    restartButton.addEventListener('click', () => {
      game.restart({ seed: nextSeed() })
      renderer.showScreen('game')
      renderer.render(game)
    })
  }

  if (fullscreenButton) {
    fullscreenButton.addEventListener('click', () => toggleFullscreen(app))
  }

  controller.bind()
  renderer.showScreen('welcome')

  // ?autostart=1 jumps straight into the dungeon, handy for demos and screenshots.
  if (window.location && window.location.search.includes('autostart=1')) {
    game.start()
    renderer.showScreen('game')
    renderer.render(game)
  }

  return { game, renderer, controller }
}

if (typeof document !== 'undefined') {
  boot()
}
