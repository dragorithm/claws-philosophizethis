const episodeFile = {}
const INVALID = /[\\/:*?"<>|\r\n\t]/g
const MAX_NAME = 140
const ID_WIDTH = 3

/**
 * Zero-pads an episode number to the width used in file names and log lines.
 *
 * @param {number} id
 * @returns {string}
 * @example
 * const episodeFile = require('./episode-file.cjs')
 * episodeFile.pad(1)   // '001'
 * episodeFile.pad(245) // '245'
 */
episodeFile.pad = (id) => String(id).padStart(ID_WIDTH, '0')

const NAME_PATTERN = new RegExp(`^\\[\\d{4}\\.\\d{1,2}\\.\\d{1,2}\\]-\\[(\\d{${ID_WIDTH}})\\]`)

/**
 * Reads the episode number out of a stored file name, e.g.
 * "[2013.6.6]-[001]-[Ionian Pre-Socratic Philosophy].txt" -> 1.
 * Anything that does not match the layout this project writes is skipped.
 *
 * @param {string} name
 * @returns {number|null}
 * @example
 * const episodeFile = require('./episode-file.cjs')
 * episodeFile.idFromName('[2013.6.6]-[001]-[Ionian].txt') // 1
 * episodeFile.idFromName('catalog.json')                  // null
 */
episodeFile.idFromName = (name) => {
    if (typeof name !== 'string') return null
    const match = NAME_PATTERN.exec(name)
    if (!match) return null
    const id = Number(match[1])
    return id > 0 ? id : null
}

/**
 * Strips characters that a file name cannot carry, collapses whitespace and
 * trims leading/trailing dots and spaces, which Windows silently eats.
 *
 * @param {string} name
 * @returns {string}
 */
const safeName = (name) =>
    String(name || '')
        .replace(INVALID, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[.\s]+|[.\s]+$/g, '')
        .slice(0, MAX_NAME)
        .trim()

/**
 * Builds the on-disk name: [2013.6.6]-[001]-[Title].txt.
 *
 * @param {number} id
 * @param {string} title
 * @param {{year: number, month: number, day: number}} date
 * @returns {string}
 * @example
 * const episodeFile = require('./episode-file.cjs')
 * const date = { year: 2013, month: 6, day: 6 }
 * episodeFile.fileName(1, 'Ionian Pre-Socratic Philosophy', date)
 * // '[2013.6.6]-[001]-[Ionian Pre-Socratic Philosophy].txt'
 * episodeFile.fileName(15, '', date)
 * // '[2013.6.6]-[015]-[Episode 015].txt'
 */
episodeFile.fileName = (id, title, date) => {
    const day = `${date.year}.${date.month}.${date.day}`
    const name = safeName(title) || `Episode ${episodeFile.pad(id)}`
    return `[${day}]-[${episodeFile.pad(id)}]-[${name}].txt`
}

Object.freeze(episodeFile)
module.exports = episodeFile
