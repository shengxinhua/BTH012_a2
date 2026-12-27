/**
 * Deterministic pseudo random helpers used by the dungeon generator.
 * @module prng
 */

/**
 * Creates a seeded pseudo random generator (mulberry32).
 * The same seed always produces the same sequence, which makes a dungeon
 * reproducible and therefore testable.
 * @param {number} seed - Integer seed value.
 * @returns {() => number} Function returning a float in the range [0, 1).
 */
export function createRandom (seed = 1) {
  let state = seed >>> 0

  return function random () {
    state = (state + 0x6D2B79F5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Returns a random integer between min and max (both inclusive).
 * @param {() => number} random - Random generator.
 * @param {number} min - Lowest value.
 * @param {number} max - Highest value.
 * @returns {number} Random integer inside the range.
 */
export function randomInt (random, min, max) {
  return min + Math.floor(random() * (max - min + 1))
}

/**
 * Picks one element from a list.
 * @param {() => number} random - Random generator.
 * @param {Array<*>} list - Source list.
 * @returns {*} A random element, or undefined when the list is empty.
 */
export function pick (random, list) {
  if (!Array.isArray(list) || list.length === 0) {
    return undefined
  }
  return list[randomInt(random, 0, list.length - 1)]
}

/**
 * Generator that yields every element of a list in a pseudo random order.
 * @param {() => number} random - Random generator.
 * @param {Array<*>} list - Source list.
 * @yields {*} Elements of the list, shuffled.
 */
export function * shuffled (random, list) {
  const copy = [...list]

  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapWith = randomInt(random, 0, index)
    const temporary = copy[index]
    copy[index] = copy[swapWith]
    copy[swapWith] = temporary
  }

  for (const value of copy) {
    yield value
  }
}
