const metaUtil = {}
const WORD = 'episode'
const DASHES = new Set(['-', '\u2013', '\u2014', '\u2026'])
const HASH = '#'

const isDigit = (char) => char >= '0' && char <= '9'
const isSpace = (char) => char === ' ' || char === '\t'

/**
 * Reads the number that follows an "Episode" marker starting at `from`, and
 * reports where it ended. Returns null when no digits follow.
 *
 * @param {string} text
 * @param {number} from - Index of the "episode" word.
 * @returns {{id: number, end: number}|null}
 */
const readNumber = (text, from) => {
    let index = from + WORD.length
    while (isSpace(text[index])) index++
    if (text[index] === HASH) {
        index++
        while (isSpace(text[index])) index++
    }
    const start = index
    while (isDigit(text[index])) index++
    if (index === start) return null
    return { id: Number(text.slice(start, index)), end: index }
}

/**
 * Skips the separator that stands between the number and the title: one dash
 * or ellipsis character, or three dots. A lone dot is not a separator.
 *
 * @param {string} text
 * @param {number} from
 * @returns {number} Index of the title.
 */
const skipSeparator = (text, from) => {
    let index = from
    while (isSpace(text[index])) index++
    if (text.startsWith('...', index)) {
        index += 3
    } else if (DASHES.has(text[index])) {
        index++
    }
    while (isSpace(text[index])) index++
    return index
}

/**
 * Reads the episode number out of a site title, wherever "Episode" appears.
 * Returns null for items that are not numbered (bonus episodes, interviews),
 * so the caller can filter them out instead of inventing an id.
 *
 * @param {string} title
 * @returns {number|null}
 * @example
 * const metaUtil = require('./episode-meta.cjs')
 * metaUtil.number('Episode #245 - The Rival')   // 245
 * metaUtil.number('Bonus: Listener Questions')  // null
 */
metaUtil.number = (title) => {
    const text = String(title || '').trim()
    const at = text.toLowerCase().indexOf(WORD)
    if (at === -1) return null
    const hit = readNumber(text, at)
    return hit ? hit.id : null
}

/**
 * Drops a leading "Episode #245 ..." and its separator, keeping the title.
 * Text that does not start with the marker is returned unchanged, and an empty
 * result is legal: a bare "Episode 15" carries no title.
 *
 * @param {string} title
 * @returns {string}
 * @example
 * const metaUtil = require('./episode-meta.cjs')
 * metaUtil.stripPrefix('Episode #245 - The Rival')       // 'The Rival'
 * metaUtil.stripPrefix('Episode 15')                     // ''
 * metaUtil.stripPrefix('Bonus: Listener Questions')      // 'Bonus: Listener Questions'
 */
metaUtil.stripPrefix = (title) => {
    const text = String(title || '').trim()
    if (!text.toLowerCase().startsWith(WORD)) return text
    const hit = readNumber(text, 0)
    if (!hit) return text
    return text.slice(skipSeparator(text, hit.end)).trim()
}

Object.freeze(metaUtil)
module.exports = metaUtil
